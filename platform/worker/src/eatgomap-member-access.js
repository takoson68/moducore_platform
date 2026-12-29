import { requireWebUser } from './eatgomap-partner.js'
import { HttpError } from './response.js'

// 選頭像登入後即可使用聚會、通知與行事曆，只限這兩位成員。
export const MEMBER_IDS = [1, 2]

export async function requireMember(request, env) {
  const user = await requireWebUser(request, env)
  if (!MEMBER_IDS.includes(user.id)) throw new HttpError(403, 'MEMBER_ONLY', '只有 EatGoMap 成員可以使用。')
  return user
}
