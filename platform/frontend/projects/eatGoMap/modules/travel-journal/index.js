import { routes } from './routes.js'
import { createTravelJournalStore } from './store.js'

export default {
  name: 'travel-journal',
  setup: {
    stores: { eatGoMapTravelJournalStore: createTravelJournalStore },
    routes
  }
}
