import { getEnv } from "@/lib/env";
import { CashfreePaymentProvider } from "@/lib/payments/cashfree";
import { RazorpayPaymentProvider } from "@/lib/payments/razorpay";
import type { GatewayName, PaymentProvider } from "@/lib/payments/types";

const cashfree = new CashfreePaymentProvider();
const razorpay = new RazorpayPaymentProvider();

export function getActivePaymentProvider(): PaymentProvider {
  const { PAYMENT_GATEWAY } = getEnv();
  return getPaymentProviderByName(PAYMENT_GATEWAY);
}

export function getPaymentProviderByName(name: GatewayName): PaymentProvider {
  switch (name) {
    case "CASHFREE":
      return cashfree;
    case "RAZORPAY":
      return razorpay;
    default:
      throw new Error(`Unsupported payment gateway: ${name}`);
  }
}
