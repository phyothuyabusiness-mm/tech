-- PTY-TECH Invoice / Voucher advance-payment upgrade
-- Non-destructive: adds payment fields to the existing repair_vouchers table.
-- Existing voucher records remain intact and default to unpaid.
ALTER TABLE public.repair_vouchers
  ADD COLUMN IF NOT EXISTS paid_amount numeric(14,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS payment_method text NOT NULL DEFAULT 'cash';

-- Keep historical paid amounts within the voucher total.
UPDATE public.repair_vouchers
SET paid_amount = LEAST(GREATEST(COALESCE(paid_amount, 0), 0), GREATEST(COALESCE(total_amount, 0), 0))
WHERE paid_amount IS NULL
   OR paid_amount < 0
   OR paid_amount > COALESCE(total_amount, 0);

COMMENT ON COLUMN public.repair_vouchers.paid_amount IS 'Amount received in advance or paid against this voucher, in MMK.';
COMMENT ON COLUMN public.repair_vouchers.payment_method IS 'Payment method: cash, kpay, wavepay, bank, or other.';
