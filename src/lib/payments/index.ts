import {
  getEnv,
  isCashfreeConfigured,
  isRazorpayConfigured,
} from "@/lib/env";
import { CashfreePaymentProvider } from "@/lib/payments/cashfree";
import { RazorpayPaymentProvider } from "@/lib/payments/razorpay";
import type { GatewayName, PaymentProvider } from "@/lib/payments/types";

const cashfree = new CashfreePaymentProvider();
const razorpay = new RazorpayPaymentProvider();

/**
 * Resolves the active payment gateway with priority given to Razorpay:
 * - Honors CASHFREE only when PAYMENT_GATEWAY=CASHFREE and Cashfree keys exist
 *   (or when only Cashfree is configured).
 * - Otherwise selects RAZORPAY whenever Razorpay keys are configured or as the default.
 */
export function resolveActiveGatewayName(): GatewayName {
  const { PAYMENT_GATEWAY } = getEnv();
  const razorpayReady = isRazorpayConfigured();
  const cashfreeReady = isCashfreeConfigured();

  if (PAYMENT_GATEWAY === "CASHFREE" && cashfreeReady) {
    return "CASHFREE";
  }

  if (razorpayReady) {
    return "RAZORPAY";
  }

  if (cashfreeReady) {
    return "CASHFREE";
  }

  return "RAZORPAY";
}

export function getActivePaymentProvider(): PaymentProvider {
  return getPaymentProviderByName(resolveActiveGatewayName());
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
