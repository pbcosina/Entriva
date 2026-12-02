import { useId, useState } from 'react';
import { today } from '@internationalized/date';
import { ListFilter } from 'lucide-react';
import { Button, Dialog, DialogTrigger, Heading, Popover } from 'react-aria-components';
import { defaultDateFilter, hasDateWindow } from '../services/dateFilters.js';
import { timeZone } from '../services/dates.js';
import { DateControl, SelectControl, TimeControl } from './PickerControls.jsx';
import { Field } from './ui.jsx';

const presets = [
  ['Today', 0, 0], ['Yesterday', 1, 1], ['Last 7 days', 6, 0], ['Last 30 days', 29, 0],
];
const dateFields = [['fromDate', 'Start date'], ['toDate', 'End date']];
const timeFields = [['fromTime', 'From time'], ['toTime', 'To time']];
const sortOptions = [{ id: 'desc', label: 'Latest first' }, { id: 'asc', label: 'Earliest first' }];

function FilterForm({ value, context, apply }) {
  const id = useId();
  const [errors, setErrors] = useState({});
  const [dates, setDates] = useState({ fromDate: value.fromDate, toDate: value.toDate, revision: 0 });

  function choosePreset(start, end) {
    const day = today(timeZone);
    setDates(({ revision }) => ({
      fromDate: day.subtract({ days: start }).toString(),
      toDate: day.subtract({ days: end }).toString(),
      revision: revision + 1,
    }));
    setErrors(({ fromTime, toTime }) => ({ fromTime, toTime }));
  }

  function submit(event) {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget));
    const invalid = {};
    for (const [field] of [...dateFields, ...timeFields]) {
      const segments = document.getElementById(id + '-' + field)?.querySelectorAll('[role="spinbutton"]:not([data-type="dayPeriod"])');
      if (!values[field] && Array.from(segments || []).some((segment) => !segment.hasAttribute('data-placeholder'))) {
        invalid[field] = 'Complete this ' + (field.endsWith('Date') ? 'date.' : 'time.');
      }
    }
    if (values.fromDate && values.toDate && values.toDate < values.fromDate) invalid.toDate = 'Use the start date or a later date.';
    if (values.fromTime && values.toTime && values.toTime < values.fromTime) invalid.toTime = 'Use the start time or a later time.';
    setErrors(invalid);
    const first = Object.keys(invalid)[0];
    if (first) {
      requestAnimationFrame(() => document.getElementById(id + '-' + first)?.querySelector('[role="spinbutton"]')?.focus());
    } else apply(values);
  }

  return (
    <form onSubmit={submit} noValidate className="date-filter-form">
      <div>
        <Heading slot="title" className="text-xl">Filter date and time</Heading>
        <p className="field-hint mt-1">{context} · Cebu time</p>
      </div>
      <div className="date-filter-presets" role="group" aria-label="Quick date ranges">
        {presets.map(([label, start, end]) => <button type="button" key={label} onClick={() => choosePreset(start, end)}>{label}</button>)}
      </div>
      <fieldset aria-describedby={id + '-date-help'}>
        <legend className="sr-only">Date range</legend>
        <div className="date-filter-fields date-filter-dates">
          {dateFields.map(([name, label]) => <Field key={name} id={id + '-' + name} label={label} error={errors[name]}>
            {(control) => <DateControl key={dates.revision} control={control} name={name} defaultValue={dates[name]} required={false} />}
          </Field>)}
        </div>
        <p id={id + '-date-help'} className="field-hint mt-1.5">Enter one date for a single day.</p>
      </fieldset>
      <fieldset aria-describedby={id + '-time-help'}>
        <legend className="sr-only">Time range</legend>
        <div className="date-filter-fields">
          {timeFields.map(([name, label]) => <Field key={name} id={id + '-' + name} label={label} error={errors[name]}>
            {(control) => <TimeControl control={control} name={name} defaultValue={value[name]} required={false} />}
          </Field>)}
        </div>
        <p id={id + '-time-help'} className="field-hint mt-1.5">The time range applies to each day.</p>
      </fieldset>
      <Field id={id + '-order'} label="Sort by date and time">
        {(control) => <SelectControl control={control} name="order" options={sortOptions} defaultValue={value.order} />}
      </Field>
      <div className="date-filter-actions">
        <button type="button" className="button button-secondary" onClick={() => apply(defaultDateFilter)}>Clear filters</button>
        <button type="submit" className="button">Apply</button>
      </div>
    </form>
  );
}

export default function DateTimeFilter({ value, context, onApply, mobile = false }) {
  const [open, setOpen] = useState(false);
  const active = hasDateWindow(value) || value.order !== defaultDateFilter.order;
  const label = active ? 'Filter date and time (active)' : 'Filter date and time';
  return (
    <DialogTrigger isOpen={open} onOpenChange={setOpen}>
      <Button className={'date-filter-trigger' + (mobile ? ' date-filter-mobile' : ' date-filter-column')}
        aria-label={label} title={label} data-active={active || undefined}>
        <ListFilter size={17} aria-hidden="true" />{mobile && 'Date and time'}
      </Button>
      <Popover placement="bottom start" offset={6} containerPadding={8} className="picker-popover date-filter-popover">
        <Dialog className="date-filter-dialog">
          <FilterForm value={value} context={context} apply={(next) => { onApply(next); setOpen(false); }} />
        </Dialog>
      </Popover>
    </DialogTrigger>
  );
}
