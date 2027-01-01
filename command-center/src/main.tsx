import { createRoot } from 'react-dom/client'
import { App } from './App'
import { loadWide } from './lib/foods'
import { fitScreen } from './lib/screen'
import { load } from './lib/store'
import { startSync } from './lib/sync'
import { autoUpdate } from './lib/update'
import './index.css'

fitScreen()

// The big food list loads after the first paint, so it never slows the launch.
void load().then(() => { startSync(); setTimeout(() => void loadWide().catch(() => {}), 600) })
createRoot(document.getElementById('root')!).render(<App />)

autoUpdate()
