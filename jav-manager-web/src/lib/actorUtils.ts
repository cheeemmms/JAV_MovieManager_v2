export function calcAge(dateofBirth: string): number | null {
  if (!dateofBirth) return null
  const match = dateofBirth.match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (!match) return null
  const birth = new Date(parseInt(match[1]), parseInt(match[2]) - 1, parseInt(match[3]))
  const now = new Date()
  let age = now.getFullYear() - birth.getFullYear()
  if (now.getMonth() < birth.getMonth() || (now.getMonth() === birth.getMonth() && now.getDate() < birth.getDate())) {
    age--
  }
  return age
}
