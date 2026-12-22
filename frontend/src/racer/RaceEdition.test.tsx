import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import RaceEdition from './RaceEdition'

// The phone app paints the strips around the page in the shell's background colour.
it('darkens the shell while the game is open and restores it after', () => {
  const { container } = render(<div className="teacher-shell" style={{ backgroundColor: 'rgb(242, 242, 247)' }}><RaceEdition uk={false} /></div>)
  const shell = container.querySelector('.teacher-shell')!
  fireEvent.click(screen.getByRole('button', { name: /Играть/ }))
  expect(getComputedStyle(shell).backgroundColor).toBe('rgb(16, 17, 21)')
  fireEvent.click(screen.getByRole('button', { name: /Игры/ }))
  expect(getComputedStyle(shell).backgroundColor).toBe('rgb(242, 242, 247)')
})
