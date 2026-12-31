// Interdit : un composant dumb du site qui lit un service.
import { useQueueView } from "../../data/service/queue.service";

export function FileCount() {
  return <p>{useQueueView("fr").files.length}</p>;
}
