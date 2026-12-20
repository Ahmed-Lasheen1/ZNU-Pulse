import { useLocation, useParams } from 'react-router-dom'

// Module and stage named by a module page address: "/page/slug/stage", or the older "?module=&stage=" query.
export function useModuleRoute(): { moduleKey: string | null; stage: string | null } {
  const { moduleKey: pathKey, stage: pathStage } = useParams()
  const { search } = useLocation()
  const query = new URLSearchParams(search)
  return {
    moduleKey: pathKey || query.get('module') || null,
    stage: pathStage || query.get('stage') || null,
  }
}
