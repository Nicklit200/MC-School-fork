// Two quick taps enlarge a page in Safari. In the game every gesture belongs to the player, so as long as the page is
// larger than usual, two fingers may make it small again, and a line says so in the part he sees.
export function watchZoom(view = window.visualViewport) {
  if (!view) return
  const root = document.documentElement, note = document.createElement('p')
  note.id = 'zoom'
  note.textContent = 'Страница увеличена. Сведите два пальца, чтобы вернуть размер.'
  const look = () => {
    const large = view.scale > 1.02
    root.classList.toggle('zoomed', large)
    if (!large) return note.remove()
    Object.assign(note.style, { left: view.offsetLeft + 'px', top: view.offsetTop + 'px', width: view.width + 'px', fontSize: 15 / view.scale + 'px' })
    if (!note.isConnected) document.body.append(note)
  }
  view.addEventListener('resize', look)
  view.addEventListener('scroll', look)
  look()
}
