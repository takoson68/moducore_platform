import { markRaw } from 'vue'

// Google 店家建議。地圖搜尋傳入目前範圍作為偏好，網路收集找店不傳，避免遠地的店被排除。
export async function fetchPlaceSuggestions(AutocompleteSuggestion, { input, sessionToken, bounds }) {
  const request = { input, sessionToken, language: 'zh-TW' }
  if (bounds) request.locationBias = bounds
  const { suggestions = [] } = await AutocompleteSuggestion.fetchAutocompleteSuggestions(request)
  return suggestions.filter(item => item.placePrediction).slice(0, 6).map(({ placePrediction: prediction }) => {
    const text = prediction.text.toString()
    return {
      id: prediction.placeId, prediction: markRaw(prediction), text,
      name: prediction.mainText?.toString() || text, address: prediction.secondaryText?.toString() || ''
    }
  })
}
