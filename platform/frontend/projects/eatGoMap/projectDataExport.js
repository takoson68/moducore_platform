function first(source, names, fallback = null) {
  for (const name of names) if (Object.hasOwn(source || {}, name)) return source[name]
  return fallback
}

function numberOrNull(value) {
  if (value === null || value === undefined || value === '') return null
  const number = Number(value)
  return Number.isFinite(number) ? number : null
}

function fallback(value, alternative) {
  return value === null || value === undefined || value === '' ? alternative : value
}

function mapDetails(place) {
  const source = first(place, ['map_details', 'google_details', 'details'], null) || place
  const coordinates = first(source, ['coordinates', 'location'], null)
  const lat = numberOrNull(coordinates?.lat ?? coordinates?.[0])
  const lng = numberOrNull(coordinates?.lng ?? coordinates?.[1])
  return {
    name: first(source, ['name', 'displayName'], ''),
    address: first(source, ['address', 'formattedAddress'], ''),
    phone: first(source, ['phone', 'nationalPhoneNumber'], ''),
    coordinates: lat === null || lng === null ? null : { lat, lng },
    fetched_at: numberOrNull(first(source, ['fetched_at', 'fetchedAt', 'detailsFetchedAt'], null)),
    refresh_failures: Number(first(source, ['refresh_failures', 'detailsRefreshFailures'], 0)) || 0,
    refresh_error: first(source, ['refresh_error', 'detailsRefreshError'], '') || ''
  }
}

function createdBy(place) {
  const source = first(place, ['created_by', 'createdBy'], null)
  if (!source || typeof source !== 'object') return null
  return {
    id: numberOrNull(first(source, ['id', 'user_id', 'userId'], null)),
    display_name: first(source, ['display_name', 'displayName', 'name'], ''),
    avatar_code: first(source, ['avatar_code', 'avatarCode'], '')
  }
}

export function mapEatGoMapPlaceForExport(place = {}) {
  const id = numberOrNull(first(place, ['id', 'place_id'], null))
  const googlePlaceId = first(place, ['google_place_id', 'googlePlaceId', 'placeId'], null)
  if (!Number.isInteger(id) || id <= 0 || typeof googlePlaceId !== 'string' || !googlePlaceId.trim()) return null
  const details = mapDetails(place)
  return {
    id,
    google_place_id: googlePlaceId.trim(),
    category: first(place, ['category'], null),
    custom_name: fallback(first(place, ['custom_name', 'customName'], null), details.name || null),
    custom_address: fallback(first(place, ['custom_address', 'customAddress'], null), details.address || null),
    custom_phone: fallback(first(place, ['custom_phone', 'customPhone'], null), details.phone || null),
    custom_note: first(place, ['custom_note', 'personalNote'], null),
    custom_rating: numberOrNull(first(place, ['custom_rating', 'customRating'], null)),
    latitude: numberOrNull(fallback(first(place, ['latitude'], null), details.coordinates?.lat)),
    longitude: numberOrNull(fallback(first(place, ['longitude'], null), details.coordinates?.lng)),
    created_by: createdBy(place),
    check_ins_count: Number(first(place, ['check_ins_count', 'checkInsCount'], 0)) || 0,
    created_at: first(place, ['created_at', 'createdAt'], null),
    updated_at: first(place, ['updated_at', 'updatedAt'], null),
    is_archived: Boolean(first(place, ['is_archived', 'isArchived'], false)),
    map_details: details
  }
}
