import { useState } from 'react'
import { getPulseTheme } from '@/shared/theme/premiumTheme'
import IconPicker from '@/features/admin/common/IconPicker'
import AdminFormCard from '@/features/admin/common/AdminFormCard'
import { inStyle as adminInStyle, fieldLabel } from '@/features/admin/common/adminStyles'
import { useAdminEntityCrud } from '@/features/admin/common/useAdminEntityCrud'
import { REQUIRED_FIELDS_MESSAGE } from '@/features/admin/common/useAdminContext'
import { MODULE_DEFAULTS, SLUG_PATTERN, normalizeName, slugifyName } from '@/features/admin/common/adminHelpers'
import { RESERVED_MODULE_SLUGS } from '@/services/content/modules'
import type { AdminModule } from '@/features/admin/common/adminTypes'

interface ModuleFormProps {
  dark: boolean
  module: AdminModule | null
  modules: AdminModule[]
  showMessage: (message: string) => void
  onSaved: () => void
  onDone: () => void
}

// Form for adding or editing a module, including the link name used in its page address.
export default function ModuleForm({ dark, module, modules, showMessage, onSaved, onDone }: ModuleFormProps) {
  const pt = getPulseTheme(dark)
  const inStyle = adminInStyle(pt, dark)
  const editing = !!module

  const [name, setName] = useState(module?.name ?? '')
  const [slug, setSlug] = useState(module?.slug ?? '')
  // Once the admin edits the link name (or the module already has one), typing the name no longer rewrites it.
  const [slugTouched, setSlugTouched] = useState(!!module?.slug)
  const [color, setColor] = useState(module?.color ?? MODULE_DEFAULTS.color)
  const [icon, setIcon] = useState(module?.icon || MODULE_DEFAULTS.icon)
  const [status, setStatus] = useState<AdminModule['status']>(module?.status ?? MODULE_DEFAULTS.status)

  // Clears the form and tells the parent the edit is finished.
  function resetForm() {
    setName('')
    setSlug('')
    setSlugTouched(false)
    setColor(MODULE_DEFAULTS.color)
    setIcon(MODULE_DEFAULTS.icon)
    setStatus(MODULE_DEFAULTS.status)
    onDone()
  }

  // Updates the name and, until the link name is edited by hand, suggests a matching one.
  function changeName(value: string) {
    setName(value)
    if (!slugTouched) setSlug(slugifyName(value))
  }

  // Updates the link name by hand, keeping it lowercase with hyphens instead of spaces.
  function changeSlug(value: string) {
    setSlugTouched(true)
    setSlug(value.toLowerCase().replace(/\s+/g, '-'))
  }

  const crud = useAdminEntityCrud({
    table: 'modules',
    label: 'Module',
    editingId: module?.id ?? null,
    buildPayload: () => ({ name, slug: slug || null, color, icon, status }),
    resetForm,
    refresh: onSaved,
    showMessage,
  })

  // Validates the name and link name, rejects duplicates and reserved names, then saves.
  function save() {
    if (crud.saving) return
    if (!name) return showMessage(REQUIRED_FIELDS_MESSAGE)
    if (slug && !SLUG_PATTERN.test(slug)) return showMessage('❌ Link name can only use lowercase letters, numbers and single hyphens')
    if (slug && RESERVED_MODULE_SLUGS.includes(slug)) return showMessage('❌ This link name is reserved by the app — pick another')
    const duplicate = modules.some(m => normalizeName(m.name) === normalizeName(name) && m.id !== module?.id)
    if (duplicate) return showMessage('❌ A module with this name already exists')
    const slugTaken = !!slug && modules.some(m => m.slug === slug && m.id !== module?.id)
    if (slugTaken) return showMessage('❌ Another module already uses this link name')
    crud.save()
  }

  return (
    <AdminFormCard
      dark={dark}
      noun="Module"
      editing={editing}
      addLabel="Add Module"
      saving={crud.saving}
      onSave={save}
      onCancel={editing ? resetForm : undefined}
    >
      <input placeholder="Module name" value={name} onChange={e => changeName(e.target.value)} style={inStyle} />
      <label style={fieldLabel(pt)}>Link name — shown in the page address (leave empty to use the id)</label>
      <input
        dir="ltr"
        placeholder="e.g. neuro"
        value={slug}
        onChange={e => changeSlug(e.target.value)}
        style={inStyle}
      />
      {editing && module?.slug && module.slug !== slug && (
        <p style={{ color: pt.amber, fontSize: 12, fontWeight: 600, marginBottom: 14 }}>
          Changing the link name breaks bookmarks that use the old one.
        </p>
      )}
      <IconPicker value={icon} onChange={setIcon} inStyle={inStyle} pt={pt} />
      <div className="admin-form-row-2">
        <div>
          <label style={fieldLabel(pt)}>Color</label>
          <input aria-label="Module color" type="color" value={color} onChange={e => setColor(e.target.value)} style={{ ...inStyle, padding: 4, height: 48, marginBottom: 0 }} />
        </div>
        <div>
          <label style={fieldLabel(pt)}>Status</label>
          <select aria-label="Module status" value={status} onChange={e => setStatus(e.target.value as AdminModule['status'])} style={{ ...inStyle, marginBottom: 0 }}>
            <option value="active">Active</option>
            <option value="completed">Completed</option>
          </select>
        </div>
      </div>
    </AdminFormCard>
  )
}
