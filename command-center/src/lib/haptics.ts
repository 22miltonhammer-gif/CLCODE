/**
 * Safari has no vibration API. Toggling a native switch is the only way to get a tick on
 * iPhone, and only some iOS versions allow it from script. Where neither works this is silent.
 */
let label: HTMLLabelElement | null = null

export function tick(ms = 8) {
  if (navigator.vibrate) {
    navigator.vibrate(ms)
    return
  }
  if (!label) {
    label = document.createElement('label')
    label.ariaHidden = 'true'
    label.style.display = 'none'
    const input = document.createElement('input')
    input.type = 'checkbox'
    input.setAttribute('switch', '')
    label.append(input)
    document.body.append(label)
  }
  label.click()
}
