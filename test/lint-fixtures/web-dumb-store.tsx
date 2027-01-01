// Interdit : un composant dumb du site qui lit un store.
import { useQueueView } from "../queue/queue.store";

export function FileCount() {
  return <p>{useQueueView("fr").files.length}</p>;
}
