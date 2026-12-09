import { deviceTestStatuses, deviceTestingGroups, type DeviceTestResults } from '@/lib/device-testing'

export function DeviceTestingForm({ initialResults }: { initialResults?: DeviceTestResults }) {
  return (
    <fieldset className="device-checklist-form">
      <legend>Device testing checklist</legend>
      <p>Choose a result for every item. Buyers can review these checks on the listing.</p>
      {deviceTestingGroups.map((group) => (
        <fieldset className="device-checklist-group" key={group.title}>
          <legend>{group.title}</legend>
          {group.items.map((item) => (
            <label className="device-check-item" key={item.id}>
              <span>{item.label}</span>
              <select
                name={`deviceTest_${item.id}`}
                aria-label={`${item.label} result`}
                defaultValue={initialResults ? initialResults[item.id] ?? 'not_tested' : ''}
                required
              >
                <option value="" disabled>Choose result</option>
                {deviceTestStatuses.map((status) => (
                  <option value={status.value} key={status.value}>{status.label}</option>
                ))}
              </select>
            </label>
          ))}
        </fieldset>
      ))}
    </fieldset>
  )
}
