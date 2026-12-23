import { createAvatarStore } from './avatarStore.js'
import { routes } from './routes.js'
import { createEatGoMapFavoriteStore, createEatGoMapMapPreferenceStore, createEatGoMapMemberStore, createEatGoMapPlaceExtrasStore, createEatGoMapWebLinkStore } from './store.js'

export default {
  name: 'map-home',
  setup: {
    stores: {
      eatGoMapAvatarStore: createAvatarStore,
      eatGoMapFavoriteStore: createEatGoMapFavoriteStore,
      eatGoMapMemberStore: createEatGoMapMemberStore,
      eatGoMapMapPreferenceStore: createEatGoMapMapPreferenceStore,
      eatGoMapPlaceExtrasStore: createEatGoMapPlaceExtrasStore,
      eatGoMapWebLinkStore: createEatGoMapWebLinkStore
    },
    routes
  }
}
