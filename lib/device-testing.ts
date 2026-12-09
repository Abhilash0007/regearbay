export const deviceTestingGroups = [
  {
    title: 'Physical condition',
    items: [
      { id: 'screen_display', label: 'Screen/display has no cracks' },
      { id: 'body_frame', label: 'Body/frame condition checked' },
      { id: 'dents_scratches', label: 'No visible dents or major scratches' },
      { id: 'buttons_switches', label: 'Buttons and switches working' },
      { id: 'ports_connectors', label: 'Ports and connectors checked' },
      { id: 'liquid_damage', label: 'No signs of liquid damage' },
    ],
  },
  {
    title: 'Functional testing',
    items: [
      { id: 'power', label: 'Device powers on and shuts down' },
      { id: 'touch_buttons', label: 'Touchscreen/buttons respond correctly' },
      { id: 'charging', label: 'Charging works' },
      { id: 'battery', label: 'Battery condition checked' },
      { id: 'speakers_microphone', label: 'Speakers and microphone working' },
      { id: 'wifi_bluetooth', label: 'Wi-Fi and Bluetooth working' },
      { id: 'camera', label: 'Camera tested (if applicable)' },
      { id: 'major_functions', label: 'All major functions tested' },
    ],
  },
  {
    title: 'Software and security',
    items: [
      { id: 'operating_system', label: 'Operating system boots correctly' },
      { id: 'software_errors', label: 'No major software errors' },
      { id: 'account_lock', label: 'Device is not account locked' },
      { id: 'factory_reset', label: 'Factory reset completed (when appropriate)' },
      { id: 'imei_serial', label: 'IMEI/serial number checked (where applicable)' },
    ],
  },
  {
    title: 'Accessories',
    items: [
      { id: 'original_charger', label: 'Original charger included (if claimed)' },
      { id: 'charging_cable', label: 'Charging cable checked' },
      { id: 'box', label: 'Box available (if claimed)' },
      { id: 'other_accessories', label: 'Other accessories checked' },
    ],
  },
] as const

export const deviceTestStatuses = [
  { value: 'passed', label: 'Pass' },
  { value: 'needs_attention', label: 'Needs attention' },
  { value: 'not_tested', label: 'Not tested' },
  { value: 'not_applicable', label: 'Not applicable' },
] as const

export type DeviceTestStatus = (typeof deviceTestStatuses)[number]['value']
export type DeviceTestResults = Record<string, DeviceTestStatus>

export function readDeviceTestResults(formData: FormData): Record<string, unknown> {
  return Object.fromEntries(
    deviceTestingGroups.flatMap((group) =>
      group.items.map((item) => [item.id, formData.get(`deviceTest_${item.id}`)]),
    ),
  )
}
