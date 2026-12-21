import { useId, useState } from 'react';
import type { InvoiceAllocationInput, OrderDto } from '@cafe/contracts';
import { money } from '../../lib/api';
import './SplitCheckout.css';

const maxAllocations = 100;
const maxQuantity = 100;

export function SplitCheckout({
  order,
  disabled,
  onCheckout,
}: {
  order: OrderDto;
  disabled: boolean;
  onCheckout: (allocations: InvoiceAllocationInput[]) => void;
}) {
  const fieldPrefix = useId();
  const [values, setValues] = useState<Record<string, string>>({});
  const rows = order.items
    .filter(
      (item) => item.status === 'SERVED' && item.paidQuantity < item.quantity,
    )
    .map((item) => {
      const value = values[item.id] ?? '0';
      const quantity = Number(value);
      const remaining = item.quantity - item.paidQuantity;
      const maximum = Math.min(remaining, maxQuantity);
      const invalid =
        !Number.isInteger(quantity) || quantity < 0 || quantity > maximum;
      return { item, value, quantity, remaining, maximum, invalid };
    });
  const chosen = rows.filter(
    ({ quantity, invalid }) => !invalid && quantity > 0,
  );
  const total = chosen.reduce(
    (sum, { item, quantity }) => sum + item.unitPriceVnd * quantity,
    0,
  );
  const tooMany = chosen.length > maxAllocations;
  const canSubmit =
    !disabled && total > 0 && !tooMany && rows.every(({ invalid }) => !invalid);

  return (
    <details className="pos-split-checkout">
      <summary>Tách hóa đơn</summary>
      {rows.length === 0 ? (
        <p>Chưa có món đã giao còn số lượng chưa thu.</p>
      ) : (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (canSubmit)
              onCheckout(
                chosen.map(({ item, quantity }) => ({
                  orderItemId: item.id,
                  quantity,
                })),
              );
          }}
        >
          <fieldset disabled={disabled} aria-label="Số lượng thu riêng">
            <p>Chọn số lượng cần thu từ các món đã giao. Nhập 0 để bỏ qua.</p>
            {rows.map(({ item, value, remaining, maximum, invalid }) => {
              const field = `${fieldPrefix}-${item.id}`;
              return (
                <div className="pos-split-row" key={item.id}>
                  <label htmlFor={field}>
                    Số lượng thu · {item.name}
                    {item.note && ` · ${item.note}`}
                  </label>
                  <input
                    id={field}
                    type="number"
                    inputMode="numeric"
                    min={0}
                    max={maximum}
                    step={1}
                    value={value}
                    aria-invalid={invalid || undefined}
                    aria-describedby={`${field}-hint`}
                    onChange={(event) => {
                      const value = event.currentTarget.value;
                      setValues((previous) => ({
                        ...previous,
                        [item.id]: value,
                      }));
                    }}
                  />
                  <small id={`${field}-hint`}>
                    {invalid
                      ? `Nhập số nguyên từ 0 đến ${maximum}.`
                      : `Chưa thu ${remaining} · ${money(item.unitPriceVnd)}/món`}
                  </small>
                </div>
              );
            })}
            {tooMany && (
              <p role="alert">
                Chọn tối đa {maxAllocations} dòng món cho mỗi hóa đơn.
              </p>
            )}
            <p role="status">
              Thu riêng <b>{money(total)}</b>
            </p>
            <button className="pos-btn secondary" disabled={!canSubmit}>
              Tạo hóa đơn riêng
            </button>
          </fieldset>
        </form>
      )}
    </details>
  );
}
