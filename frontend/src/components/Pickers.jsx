import { lazy } from 'react';

const picker = (name) => lazy(async () => ({ default: (await import('./PickerControls.jsx'))[name] }));

export const DateControl = picker('DateControl');
export const TimeControl = picker('TimeControl');
export const SelectControl = picker('SelectControl');
export const EventCombobox = picker('EventCombobox');
export const DateTimeFilter = lazy(() => import('./DateTimeFilter.jsx'));

export function optionEntries(labels) {
  return Object.entries(labels).map(([id, label]) => ({ id, label }));
}
