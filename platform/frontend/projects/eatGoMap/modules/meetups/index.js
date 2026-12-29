import { createMeetupSeenStore } from './seenStore.js'
import { createMeetupStore } from './store.js'

export default {
  name: 'meetups',
  setup: {
    stores: { eatGoMapMeetupSeenStore: createMeetupSeenStore, eatGoMapMeetupStore: createMeetupStore },
    ui: {
      slots: {
        'eat-go-map-overlay': {
          component: () => import('./components/MeetupOverlay.vue'),
          order: 10,
          access: { public: true, auth: true }
        },
        'eat-go-map-member-settings': {
          component: () => import('./components/CalendarSettings.vue'),
          order: 20,
          access: { public: true, auth: true }
        },
        'eat-go-map-place-actions': {
          component: () => import('./components/PlaceActions.vue'),
          order: 10,
          access: { public: true, auth: true }
        }
      }
    }
  }
}
