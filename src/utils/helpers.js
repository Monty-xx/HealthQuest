export function formatDate(date) {
  return new Date(date).toLocaleString()
}

export function getInitials(name) {
  return name?.split(' ').map(n => n[0]).join('').toUpperCase() || '?'
}