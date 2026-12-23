export const eatGoMapMembers = [
  { id: 'male', label: 'Tako', avatarCode: 'tako', userId: 1 },
  { id: 'female', label: 'Julie', avatarCode: 'julie', userId: 2 }
]

export function memberFor(user, memberId) {
  if (memberId) return eatGoMapMembers.find(m => m.id === memberId)
  if (user?.id != null && !String(user.id).startsWith('mock-')) {
    return eatGoMapMembers.find(m => m.userId === Number(user.id))
  }
  return eatGoMapMembers.find(m => m.avatarCode === user?.avatar_code)
}
