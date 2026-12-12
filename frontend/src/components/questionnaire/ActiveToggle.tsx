import { Switch } from '@chakra-ui/react'
import { useState } from 'react'

interface ActiveToggleProps {
  isActive: boolean
  onChange: (next: boolean) => Promise<void>
}

export function ActiveToggle({ isActive, onChange }: ActiveToggleProps) {
  const [busy, setBusy] = useState<boolean>(false)

  const handle = async (next: boolean): Promise<void> => {
    setBusy(true)
    try {
      await onChange(next)
    } catch {
      // state stays unchanged; the switch reflects server truth
    } finally {
      setBusy(false)
    }
  }

  return (
    <Switch.Root
      checked={isActive}
      disabled={busy}
      colorPalette="green"
      onCheckedChange={(d) => void handle(d.checked)}
    >
      <Switch.HiddenInput aria-label="Collecting responses" />
      <Switch.Control>
        <Switch.Thumb />
      </Switch.Control>
      <Switch.Label>{isActive ? 'Collecting' : 'Paused'}</Switch.Label>
    </Switch.Root>
  )
}
