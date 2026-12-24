import { Package as PackageIcon } from 'lucide-react'
import {
  ChevronDown,
  CheckCircle2,
  AlertTriangle,
  MinusCircle,
  CircleHelp,
  ShieldCheck,
} from 'lucide-react'

import {
  deviceTestingGroups,
  deviceTestStatuses,
  type DeviceTestResults,
} from '@/lib/device-testing'

export function DeviceTestingSummary({
  results,
}: {
  results: DeviceTestResults
}) {
  const statusLabels = new Map(
    deviceTestStatuses.map((status) => [status.value, status.label])
  )

  const getCounts = (items: readonly { id: string; label: string }[]) => {
    const counts = {
      passed: 0,
      needs_attention: 0,
      not_tested: 0,
      not_applicable: 0,
    }

    items.forEach((item) => {
      const status = results[item.id] ?? 'not_tested'
      counts[status]++
    })

    return counts
  }

const allCounts = {
  passed: 0,
  needs_attention: 0,
  not_tested: 0,
  not_applicable: 0,
}

let totalItems = 0

deviceTestingGroups.forEach((group) => {
  group.items.forEach((item) => {
    totalItems++

    const status = results[item.id] ?? 'not_tested'

    allCounts[status]++
  })
})


  const completed = allCounts.passed + allCounts.needs_attention

  const categoryIcons = [
    ShieldCheck,
    CheckCircle2,
    CircleHelp,
    PackageIcon,
  ]

  return (
    <section className="rg-testing-report">
      <div className="rg-testing-header">
        <div>
          <span className="rg-testing-eyebrow">DEVICE CONDITION</span>
          <h2>Device testing report</h2>
          <p>See the results of the seller's device inspection.</p>
        </div>

        <div className="rg-testing-total">
          <strong>{completed}/{totalItems}</strong>
          <span>Checks completed</span>
        </div>
      </div>

      <div className="rg-testing-progress">
        <div
          className="rg-testing-progress-fill"
          style={{
            width: `${totalItems ? (completed / totalItems) * 100 : 0}%`,
          }}
        />
      </div>

      <div className="rg-testing-legend">
        <span><i className="rg-dot passed" /> {allCounts.passed} Passed</span>
        <span><i className="rg-dot attention" /> {allCounts.needs_attention} Attention</span>
        <span><i className="rg-dot pending" /> {allCounts.not_tested} Not tested</span>
      </div>

      <div className="rg-testing-categories">
        {deviceTestingGroups.map((group, index) => {
          const counts = getCounts(group.items)
          const Icon = categoryIcons[index % categoryIcons.length]

          return (
            <details className="rg-testing-category" key={group.title}>
              <summary>
                <div className="rg-testing-category-icon">
                  <Icon size={19} />
                </div>

                <div className="rg-testing-category-info">
                  <strong>{group.title}</strong>
                  <span>
                    {counts.passed} passed
                    {counts.needs_attention > 0 &&
                      ` · ${counts.needs_attention} need attention`}
                    {counts.not_tested > 0 &&
                      ` · ${counts.not_tested} not tested`}
                    {counts.not_applicable > 0 &&
                      ` · ${counts.not_applicable} N/A`}
                  </span>
                </div>

                <ChevronDown
                  className="rg-testing-chevron"
                  size={19}
                />
              </summary>

              <div className="rg-testing-items">
                {group.items.map((item) => {
                  const status = results[item.id] ?? 'not_tested'

                  const statusIcon =
                    status === 'passed'
                      ? <CheckCircle2 size={16} />
                      : status === 'needs_attention'
                        ? <AlertTriangle size={16} />
                        : status === 'not_applicable'
                          ? <MinusCircle size={16} />
                          : <CircleHelp size={16} />

                  return (
                    <div className="rg-testing-item" key={item.id}>
                      <span>{item.label}</span>

                      <span className={`rg-testing-status ${status}`}>
                        {statusIcon}
                        {statusLabels.get(status) ?? 'Not tested'}
                      </span>
                    </div>
                  )
                })}
              </div>
            </details>
          )
        })}
      </div>

      <div className="rg-testing-disclaimer">
        <ShieldCheck size={17} />
        <p>
          Seller-reported results. These checks have not been independently
          verified by REGEARBAY.
        </p>
      </div>
    </section>
  )
}
