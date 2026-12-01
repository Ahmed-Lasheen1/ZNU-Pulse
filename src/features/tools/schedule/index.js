// Date helpers other features may import. The page components stay out of here so they remain lazy-loaded.
export {
  daysFromToday, parseLocalDate, relativeDayLabel,
  cairoDaysFromToday, examSlots, nextExamSlot, examSlotSortKey, examCountdownLabel,
} from '@/features/tools/schedule/scheduleDates'