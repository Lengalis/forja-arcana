// se uma gravação falha, desfaz as anteriores
import { MODULE_ID } from "../constants.js";
import { ForgeError } from "../util.js";

const busy = new Set();

class Transaction {
  #undo = [];

  // id escolhido antes, as flags apontam pra ele
  async create(parent, type, data) {
    if (!data.length) return [];
    const cls = CONFIG[type].documentClass;
    const made = parent
      ? await parent.createEmbeddedDocuments(type, data, { keepId: true })
      : await cls.createDocuments(data, { keepId: true });
    this.#undo.push(() =>
      remove(
        parent,
        type,
        made.map(d => d.id)
      )
    );
    // um hook pode barrar parte da criação
    if (made.length !== data.length) throw new ForgeError("FUF.Rules.Error.refused");
    return made;
  }

  async remove(parent, type, ids) {
    const present = ids.map(id => collectionOf(parent, type).get(id)).filter(Boolean);
    if (!present.length) return;
    const backup = present.map(d => d.toObject());
    await remove(
      parent,
      type,
      present.map(d => d.id)
    );
    this.#undo.push(() =>
      parent
        ? parent.createEmbeddedDocuments(type, backup, { keepId: true })
        : CONFIG[type].documentClass.createDocuments(backup, { keepId: true })
    );
  }

  // [[documento, mudanças]], mesmo tipo e mesmo pai
  async update(updates) {
    const list = updates.filter(([doc, changes]) => doc && Object.keys(changes).length);
    if (!list.length) return;
    const back = list.map(([doc, changes]) => [doc, inverse(doc, changes)]);
    await write(list);
    this.#undo.push(() => write(back));
  }

  async step(work, undo) {
    const result = await work();
    this.#undo.push(undo);
    return result;
  }

  async rollback() {
    for (const undo of this.#undo.reverse()) {
      try {
        await undo();
      } catch (error) {
        console.error(`${MODULE_ID} | não foi possível desfazer uma etapa`, error);
      }
    }
  }
}

const collectionOf = (parent, type) => (parent ? parent.getEmbeddedCollection(type) : game.collections.get(type));
const remove = (parent, type, ids) =>
  parent ? parent.deleteEmbeddedDocuments(type, ids) : CONFIG[type].documentClass.deleteDocuments(ids);

// pela classe, pra funcionar com token não vinculado
function write(list) {
  const [{ constructor, parent, pack }] = list[0];
  return constructor.updateDocuments(
    list.map(([doc, changes]) => ({ _id: doc.id, ...changes })),
    { parent, pack }
  );
}

function inverse(doc, changes) {
  const source = doc.toObject();
  const out = {};
  for (const key of Object.keys(changes)) {
    const value = foundry.utils.getProperty(source, key);
    if (value !== undefined) out[key] = value;
    // string vazia volta vazia, só flag dá pra apagar
    else if (!key.startsWith("flags.")) out[key] = "";
    else {
      const at = key.lastIndexOf(".") + 1;
      out[`${key.slice(0, at)}-=${key.slice(at)}`] = null;
    }
  }
  return out;
}

// trava os documentos, pra clique duplo não gastar o núcleo duas vezes
export async function transact(documents, work) {
  const keys = [documents]
    .flat()
    .map(d => d?.uuid)
    .filter(Boolean);
  if (keys.some(k => busy.has(k))) throw new ForgeError("FUF.Rules.Error.busy");
  for (const key of keys) busy.add(key);
  const tx = new Transaction();
  try {
    return await work(tx);
  } catch (error) {
    await tx.rollback();
    if (error instanceof ForgeError) throw error;
    console.error(`${MODULE_ID} | a forja foi desfeita`, error);
    throw new ForgeError("FUF.Rules.Error.write");
  } finally {
    for (const key of keys) busy.delete(key);
  }
}
