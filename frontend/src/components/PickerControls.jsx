import { useRef, useState } from 'react';
import { CalendarDays, Check, ChevronDown, ChevronLeft, ChevronRight, Clock3, Search, X } from 'lucide-react';
import { parseDate, parseTime, today } from '@internationalized/date';
import {
  Button, Calendar, CalendarCell, CalendarGrid, CalendarGridBody, CalendarGridHeader,
  CalendarHeaderCell, ComboBox, DateInput, DatePicker, DateSegment, Dialog, Group, Heading,
  I18nProvider, Input, ListBox, ListBoxItem, Popover, Select, SelectValue, TimeField,
} from 'react-aria-components';
import { formatCompactDate, timeZone } from '../services/dates.js';

function fieldAccessibility({ id, 'aria-describedby': description, 'aria-invalid': invalid }) {
  return { 'aria-labelledby': id + '-label', 'aria-describedby': description, isInvalid: Boolean(invalid) };
}

function OptionsPopover({ children }) {
  return <Popover className="picker-popover picker-options" placement="bottom start" offset={6} containerPadding={8} maxHeight={320}>
    {children}
  </Popover>;
}

function PickerOption({ option }) {
  return <ListBoxItem id={option.id} textValue={option.searchText ?? option.label} className="picker-option">
    {({ isSelected }) => <>
      <span className="picker-option-copy">
        <span>{option.label}</span>
        {option.detail && <small>{option.detail}</small>}
      </span>
      {isSelected && <Check size={17} aria-hidden="true" />}
    </>}
  </ListBoxItem>;
}

export function SelectControl({ control, options, name, value, defaultValue, onChange, disabled = false }) {
  return (
    <Select {...fieldAccessibility(control)} className="picker-root" name={name}
      value={value} defaultValue={defaultValue} onChange={onChange} isDisabled={disabled}>
      <Button id={control.id} className="field-control picker-trigger">
        <SelectValue className="picker-value" />
        <ChevronDown size={17} aria-hidden="true" />
      </Button>
      <OptionsPopover>
        <ListBox className="picker-list" items={options}>
          {(option) => <PickerOption option={option} />}
        </ListBox>
      </OptionsPopover>
    </Select>
  );
}

export function EventCombobox({ control, events, value, onChange, disabled = false, placeholder = 'Search by event name or date' }) {
  const input = useRef(null);
  const options = events.map((event) => {
    const detail = formatCompactDate(event.startsAt);
    return { id: event.id, label: event.title, detail, searchText: event.title + ' · ' + detail };
  });
  return (
    <ComboBox {...fieldAccessibility(control)} className="picker-root" defaultItems={options} value={value || null}
      onChange={(key) => onChange(key ?? '')} isDisabled={disabled} menuTrigger="focus" allowsEmptyCollection>
      <Group className="field-control picker-combo">
        <Search size={16} aria-hidden="true" />
        <Input id={control.id} ref={input} className="picker-search" placeholder={placeholder}
          onFocus={(event) => event.currentTarget.select()} />
        {value && <Button slot={null} className="picker-icon-button" aria-label="Clear event selection" isDisabled={disabled}
          onPress={() => { onChange(''); input.current?.focus(); }}>
          <X size={16} aria-hidden="true" />
        </Button>}
        <Button className="picker-icon-button" aria-label="Show events">
          <ChevronDown size={17} aria-hidden="true" />
        </Button>
      </Group>
      <OptionsPopover>
        <ListBox className="picker-list" renderEmptyState={() => <p className="picker-empty">No matching events.</p>}>
          {(option) => <PickerOption option={option} />}
        </ListBox>
      </OptionsPopover>
    </ComboBox>
  );
}

function Segments() {
  return <DateInput className="picker-segments">
    {(segment) => <DateSegment segment={segment} className="picker-segment" />}
  </DateInput>;
}

export function DateControl({ control, name, defaultValue, disabled = false, required = true }) {
  const [value, setValue] = useState(() => defaultValue ? parseDate(defaultValue) : null);
  const manilaToday = today(timeZone);
  return <I18nProvider locale="en-PH">
    <DatePicker {...fieldAccessibility(control)} id={control.id} className="picker-root" value={value}
      onChange={setValue} placeholderValue={manilaToday} isDisabled={disabled} isRequired={required} validationBehavior="aria">
      <input type="hidden" name={name} value={value?.toString() ?? ''} />
      <Group className="field-control picker-trigger picker-temporal">
        <Segments />
        <Button className="picker-icon-button" aria-label="Open calendar"><CalendarDays size={18} aria-hidden="true" /></Button>
      </Group>
      <Popover className="picker-popover picker-calendar-popover" placement="bottom start" offset={6} containerPadding={8}>
        <Dialog className="picker-calendar-dialog" aria-label="Choose a date">
          <Calendar defaultFocusedValue={value ?? manilaToday} className="picker-calendar">
            <header className="picker-calendar-header">
              <Button slot="previous" className="picker-icon-button"><ChevronLeft size={19} aria-hidden="true" /></Button>
              <Heading className="picker-calendar-title" />
              <Button slot="next" className="picker-icon-button"><ChevronRight size={19} aria-hidden="true" /></Button>
            </header>
            <CalendarGrid className="picker-calendar-grid">
              <CalendarGridHeader>{(day) => <CalendarHeaderCell>{day}</CalendarHeaderCell>}</CalendarGridHeader>
              <CalendarGridBody>{(date) => <CalendarCell date={date}
                className={'picker-day' + (date.compare(manilaToday) === 0 ? ' picker-today' : '')} />}</CalendarGridBody>
            </CalendarGrid>
          </Calendar>
        </Dialog>
      </Popover>
    </DatePicker>
  </I18nProvider>;
}

export function TimeControl({ control, name, defaultValue, disabled = false, required = true }) {
  const [value, setValue] = useState(() => defaultValue ? parseTime(defaultValue) : null);
  return <I18nProvider locale="en-PH">
    <TimeField {...fieldAccessibility(control)} id={control.id} className="picker-root" value={value} onChange={setValue}
      hourCycle={12} granularity="minute" shouldForceLeadingZeros isDisabled={disabled} isRequired={required} validationBehavior="aria">
      <input type="hidden" name={name} value={value?.toString().slice(0, 5) ?? ''} />
      <Group className="field-control picker-trigger picker-temporal picker-time">
        <Segments />
        <Clock3 size={17} aria-hidden="true" />
      </Group>
    </TimeField>
  </I18nProvider>;
}
