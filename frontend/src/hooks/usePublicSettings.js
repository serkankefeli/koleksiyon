import { useContext } from 'react'
import { PublicSettingsContext } from '../context/PublicSettingsContext'

export default function usePublicSettings() {
  return useContext(PublicSettingsContext) || {}
}
