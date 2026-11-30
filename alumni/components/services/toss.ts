type CardRequest = {
  method: "CARD";
  amount: { currency: "KRW"; value: number };
  orderId: string;
  orderName: string;
  customerName: string;
  customerEmail: string;
  successUrl: string;
  failUrl: string;
};

type TossSDK = {
  (clientKey: string): {
    payment: (options: { customerKey: string }) => {
      requestPayment: (request: CardRequest) => Promise<void>;
    };
  };
  ANONYMOUS: string;
};

declare global {
  interface Window {
    TossPayments?: TossSDK;
  }
}
let loading: Promise<TossSDK> | undefined;

function getSDK() {
  if (window.TossPayments) return Promise.resolve(window.TossPayments);
  if (!loading) {
    loading = new Promise<TossSDK>((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://js.tosspayments.com/v2/standard";
      script.async = true;
      function fail() {
        script.remove();
        loading = undefined;
        reject(
          new Error(
            "결제창을 불러오지 못했습니다. 연결을 확인한 뒤 다시 시도해 주세요.",
          ),
        );
      }
      script.onload = () =>
        window.TossPayments ? resolve(window.TossPayments) : fail();
      script.onerror = fail;
      document.head.appendChild(script);
    });
  }
  return loading;
}

export async function openCardCheckout(
  clientKey: string,
  orderId: string,
  amount: number,
  name: string,
  email: string,
) {
  const sdk = await getSDK();
  const payment = sdk(clientKey).payment({ customerKey: sdk.ANONYMOUS });
  await payment.requestPayment({
    method: "CARD",
    orderId,
    orderName: "서울국제고 동문회 기부금",
    amount: { currency: "KRW", value: amount },
    customerName: name,
    customerEmail: email,
    successUrl: window.location.origin + "/donate/success",
    failUrl: window.location.origin + "/donate/fail",
  });
}
