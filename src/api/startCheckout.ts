import { collection, addDoc, onSnapshot } from 'firebase/firestore';
import { auth, db } from '@/lib/firebase';

export default async function startCheckout(priceId: string): Promise<string> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error("You must be logged in to checkout");
  }

  const checkoutSessionRef = collection(
    db,
    'stripeCustomers',
    user.uid,
    'checkout_sessions'
  );

  const docRef = await addDoc(checkoutSessionRef, {
    price: priceId,
    allow_promotion_codes: true,
    // success_url: 'https://zaurtango.com', 
    success_url: window.location.href,
    // cancel_url: 'https://zaurtango.com',
    cancel_url: window.location.href,
  });

  return new Promise<string>((resolve, reject) => {
    let unsubscribe = () => {};
    let settled = false;
    const finish = (callback: () => void) => {
      if (settled) return;
      settled = true;
      callback();
      unsubscribe();
    };

    unsubscribe = onSnapshot(
      docRef,
      (snap) => {
        const data = snap.data();
        if (!data) return;

        if (data.error) {
          finish(() =>
            reject(
              new Error(
                data.error.message ?? "Unable to create a Stripe checkout session."
              )
            )
          );
          return;
        }

        if (typeof data.url === "string") {
          finish(() => resolve(data.url));
        }
      },
      (error) => finish(() => reject(error))
    );

    if (settled) unsubscribe();
  });
}
