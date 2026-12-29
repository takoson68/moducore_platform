import { createAvatarStore } from './avatarStore.js'
import { createMapHostStore } from './mapHostStore.js'
import { routes } from './routes.js'
import { createEatGoMapFavoriteStore, createEatGoMapMapPreferenceStore, createEatGoMapMemberStore, createEatGoMapPlaceExtrasStore, createEatGoMapWebLinkStore } from './store.js'

export default {
  name: 'map-home',
  setup: {
    stores: {
      eatGoMapAvatarStore: createAvatarStore,
      eatGoMapFavoriteStore: createEatGoMapFavoriteStore,
      eatGoMapMapHostStore: createMapHostStore,
      eatGoMapMemberStore: createEatGoMapMemberStore,
      eatGoMapMapPreferenceStore: createEatGoMapMapPreferenceStore,
      eatGoMapPlaceExtrasStore: createEatGoMapPlaceExtrasStore,
      eatGoMapWebLinkStore: createEatGoMapWebLinkStore
    },
    routes
  }
}
