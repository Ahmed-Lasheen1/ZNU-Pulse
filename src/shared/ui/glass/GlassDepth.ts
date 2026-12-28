import { createContext } from 'react'

// True inside a glass card, so nested surfaces draw flat instead of stacking blur on blur.
export const GlassDepthContext = createContext(false)
