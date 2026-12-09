import { useCallback, useEffect, useState } from 'react';
import { getCart, isSimulatedCart, type CartErrorReason, type CartReading, type CartStatus } from './cart';
import { useApp } from '../store/AppContext';

/** React binding for the weighing cart (Bluetooth or simulator). */
export function useCart() {
  const cart = getCart();
  const { settings, updateSettings } = useApp();
  const [status, setStatus] = useState<CartStatus>(cart.status);
  const [reading, setReading] = useState<CartReading>(cart.lastReading);
  const [errorReason, setErrorReason] = useState<CartErrorReason | null>(cart.errorReason);

  useEffect(() => {
    const a = cart.onStatus((s) => {
      setStatus(s);
      setErrorReason(cart.errorReason);
    });
    const b = cart.onReading(setReading);
    setStatus(cart.status);
    setErrorReason(cart.errorReason);
    return () => {
      a();
      b();
    };
  }, [cart]);

  /** Connect to a specific device and remember it as the farmer's cart. */
  const connectTo = useCallback(
    async (deviceId: string, name?: string) => {
      const ok = await cart.connect(deviceId, name);
      if (ok) updateSettings({ cartPaired: true, cartDeviceId: deviceId, cartName: cart.name || name });
      return ok;
    },
    [cart, updateSettings],
  );

  /** Reconnect to the saved cart. Returns 'needsScan' when no cart is saved yet. */
  const connectSaved = useCallback(async (): Promise<boolean | 'needsScan'> => {
    if (!settings.cartDeviceId) return 'needsScan';
    return connectTo(settings.cartDeviceId, settings.cartName);
  }, [connectTo, settings.cartDeviceId, settings.cartName]);

  const forget = useCallback(() => {
    cart.disconnect();
    updateSettings({ cartPaired: false, cartDeviceId: undefined, cartName: undefined });
  }, [cart, updateSettings]);

  return {
    cart,
    status,
    reading,
    errorReason,
    battery: cart.battery,
    hasSavedCart: !!settings.cartDeviceId,
    savedCartName: settings.cartName,
    connectTo,
    connectSaved,
    forget,
    disconnect: () => cart.disconnect(),
    tare: () => cart.tare(),
    simulated: isSimulatedCart(cart) ? cart : null,
  };
}
