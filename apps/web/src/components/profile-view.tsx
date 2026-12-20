'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { updateProfile, type User } from 'firebase/auth';
import {
  apiErrorResponseSchema,
  createAddressSchema,
  customerAddressSchema,
  customerProfileSchema,
  updateAddressSchema,
  updateProfileSchema,
  type CustomerAddress,
  type CustomerProfile,
} from '@nivara/validation';
import { useAuth } from '@/components/auth-provider';
import { useProtectedPageReadiness } from '@/components/app-shell';
import { getFirebaseAuth } from '@/lib/firebase-client';
import { Skeleton } from '@/components/skeleton';

interface AddressFormValues {
  label: string;
  recipientName: string;
  phone: string;
  division: string;
  district: string;
  upazilaThana: string;
  area: string;
  addressLine: string;
  postalCode: string;
}

const emptyAddress: AddressFormValues = {
  label: '',
  recipientName: '',
  phone: '',
  division: '',
  district: '',
  upazilaThana: '',
  area: '',
  addressLine: '',
  postalCode: '',
};

function responseData(value: unknown): unknown {
  return typeof value === 'object' &&
    value !== null &&
    'data' in value
    ? value.data
    : null;
}

async function responseError(response: Response): Promise<string> {
  const payload: unknown = await response.json().catch(() => null);
  const parsed = apiErrorResponseSchema.safeParse(payload);
  return parsed.success
    ? parsed.data.error.message
    : `Request failed (${response.status})`;
}

async function authorizedRequest(
  token: string,
  apiBaseUrl: string,
  path: string,
  init: RequestInit = {},
): Promise<unknown> {
  const headers = new Headers(init.headers);
  headers.set('authorization', `Bearer ${token}`);
  if (init.body) headers.set('content-type', 'application/json');
  const response = await fetch(`${apiBaseUrl}${path}`, {
    ...init,
    headers,
  });
  if (!response.ok) throw new Error(await responseError(response));
  if (response.status === 204) return null;
  return responseData(await response.json());
}

function toAddressForm(address: CustomerAddress): AddressFormValues {
  return {
    label: address.label ?? '',
    recipientName: address.recipientName,
    phone: address.phone,
    division: address.division,
    district: address.district,
    upazilaThana: address.upazilaThana,
    area: address.area,
    addressLine: address.addressLine,
    postalCode: address.postalCode ?? '',
  };
}

export function ProfileView() {
  const { user, setDisplayName } = useAuth();
  const { markReady: markProtectedPageReady, markLoading } =
    useProtectedPageReadiness();
  const [profile, setProfile] = useState<CustomerProfile | null>(null);
  const [addresses, setAddresses] = useState<CustomerAddress[]>([]);
  const [apiBaseUrl, setApiBaseUrl] = useState('');
  const [displayNameInput, setDisplayNameInput] = useState('');
  const [profilePhone, setProfilePhone] = useState('');
  const [addressForm, setAddressForm] =
    useState<AddressFormValues>(emptyAddress);
  const [addressDefault, setAddressDefault] = useState(false);
  const [editingAddressId, setEditingAddressId] = useState<string | null>(null);
  const [addressFormOpen, setAddressFormOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [profileBusy, setProfileBusy] = useState(false);
  const [addressBusy, setAddressBusy] = useState(false);
  const [deletingAddressId, setDeletingAddressId] = useState<string | null>(
    null,
  );
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loadAttempt, setLoadAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    const currentUser = user;
    if (!currentUser) return;

    async function loadProfile(currentUser: User) {
      setLoading(true);
      setError('');
      try {
        const { apiBaseUrl: baseUrl } = getFirebaseAuth();
        setApiBaseUrl(baseUrl);
        const token = await currentUser.getIdToken();
        const profilePayload = await authorizedRequest(token, baseUrl, '/me');
        const addressesPayload = await authorizedRequest(
          token,
          baseUrl,
          '/me/addresses',
        );
        const parsedProfile = customerProfileSchema.safeParse(profilePayload);
        const parsedAddresses = Array.isArray(addressesPayload)
          ? addressesPayload.map((address) =>
              customerAddressSchema.safeParse(address),
            )
          : [];
        if (
          !parsedProfile.success ||
          parsedAddresses.some((result) => !result.success)
        ) {
          throw new Error('The profile API returned invalid data.');
        }
        if (!active) return;
        const savedProfile = parsedProfile.data;
        const savedAddresses = parsedAddresses.map((result) => {
          if (!result.success) {
            throw new Error('The address data could not be validated.');
          }
          return result.data;
        });
        setProfile(savedProfile);
        setDisplayNameInput(savedProfile.displayName ?? '');
        setProfilePhone(savedProfile.phone ?? '');
        setDisplayName(
          savedProfile.displayName ?? currentUser.displayName ?? null,
        );
        setAddresses(savedAddresses);
      } catch (loadError) {
        if (active) {
          setError(
            loadError instanceof Error
              ? loadError.message
              : 'Could not load your profile.',
          );
        }
      } finally {
        if (active) {
          setLoading(false);
          markProtectedPageReady();
        }
      }
    }

    void loadProfile(currentUser);
    return () => {
      active = false;
    };
  }, [loadAttempt, markProtectedPageReady, setDisplayName, user]);

  async function handleProfileSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user || !apiBaseUrl) return;
    setProfileBusy(true);
    setError('');
    setNotice('');
    try {
      const input = updateProfileSchema.parse({
        displayName: displayNameInput.trim(),
        phone: profilePhone.trim() || null,
      });
      const token = await user.getIdToken();
      const savedProfile = customerProfileSchema.parse(
        await authorizedRequest(token, apiBaseUrl, '/me', {
          method: 'PATCH',
          body: JSON.stringify(input),
        }),
      );
      setProfile(savedProfile);
      setDisplayNameInput(savedProfile.displayName ?? '');
      setProfilePhone(savedProfile.phone ?? '');
      setDisplayName(savedProfile.displayName);
      setNotice('Your profile details have been saved.');
      try {
        await updateProfile(user, {
          displayName: savedProfile.displayName ?? '',
        });
      } catch (firebaseError) {
        setError(
          `Your Nivara profile was saved, but Firebase could not update the account name: ${
            firebaseError instanceof Error
              ? firebaseError.message
              : 'Unknown Firebase error'
          }`,
        );
      }
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : 'Could not save your profile details.',
      );
    } finally {
      setProfileBusy(false);
    }
  }

  function startNewAddress() {
    setAddressForm(emptyAddress);
    setAddressDefault(!addresses.some((address) => address.isDefault));
    setEditingAddressId(null);
    setAddressFormOpen(true);
    setError('');
    setNotice('');
  }

  function startEditAddress(address: CustomerAddress) {
    setAddressForm(toAddressForm(address));
    setAddressDefault(address.isDefault);
    setEditingAddressId(address.id);
    setAddressFormOpen(true);
    setError('');
    setNotice('');
  }

  function updateAddressList(savedAddress: CustomerAddress) {
    setAddresses((currentAddresses) => {
      const updatedAddresses = currentAddresses
        .filter((address) => address.id !== savedAddress.id)
        .map((address) =>
          savedAddress.isDefault && address.isDefault
            ? { ...address, isDefault: false }
            : address,
        );
      updatedAddresses.push(savedAddress);
      return updatedAddresses.sort(
        (left, right) =>
          Number(right.isDefault) - Number(left.isDefault) ||
          right.createdAt.localeCompare(left.createdAt),
      );
    });
  }

  async function handleAddressSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user || !apiBaseUrl) return;
    setAddressBusy(true);
    setError('');
    setNotice('');
    try {
      const input = {
        label: addressForm.label.trim() || undefined,
        recipientName: addressForm.recipientName,
        phone: addressForm.phone,
        division: addressForm.division,
        district: addressForm.district,
        upazilaThana: addressForm.upazilaThana,
        area: addressForm.area,
        addressLine: addressForm.addressLine,
        postalCode: addressForm.postalCode.trim() || null,
        isDefault: addressDefault,
      };
      const token = await user.getIdToken();
      const addressPath = editingAddressId
        ? `/me/addresses/${editingAddressId}`
        : '/me/addresses';
      const savedAddress = customerAddressSchema.parse(
        await authorizedRequest(
          token,
          apiBaseUrl,
          addressPath,
          {
            method: editingAddressId ? 'PATCH' : 'POST',
            body: JSON.stringify(
              editingAddressId
                ? updateAddressSchema.parse(input)
                : createAddressSchema.parse(input),
            ),
          },
        ),
      );
      updateAddressList(savedAddress);
      setAddressFormOpen(false);
      setEditingAddressId(null);
      setNotice(
        editingAddressId
          ? 'Delivery address updated.'
          : 'Delivery address saved.',
      );
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : 'Could not save the delivery address.',
      );
    } finally {
      setAddressBusy(false);
    }
  }

  async function handleSetDefault(address: CustomerAddress) {
    if (!user || !apiBaseUrl) return;
    setAddressBusy(true);
    setError('');
    setNotice('');
    try {
      const token = await user.getIdToken();
      const savedAddress = customerAddressSchema.parse(
        await authorizedRequest(
          token,
          apiBaseUrl,
          `/me/addresses/${address.id}`,
          {
            method: 'PATCH',
            body: JSON.stringify({ isDefault: true }),
          },
        ),
      );
      updateAddressList(savedAddress);
      setNotice('Default delivery address updated.');
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : 'Could not update the default address.',
      );
    } finally {
      setAddressBusy(false);
    }
  }

  async function handleDeleteAddress(address: CustomerAddress) {
    if (!user || !apiBaseUrl) return;
    if (!window.confirm(`Remove the address for ${address.recipientName}?`)) {
      return;
    }
    setDeletingAddressId(address.id);
    setError('');
    setNotice('');
    try {
      const token = await user.getIdToken();
      await authorizedRequest(
        token,
        apiBaseUrl,
        `/me/addresses/${address.id}`,
        { method: 'DELETE' },
      );
      setAddresses((current) =>
        current.filter((savedAddress) => savedAddress.id !== address.id),
      );
      if (editingAddressId === address.id) {
        setAddressFormOpen(false);
        setEditingAddressId(null);
      }
      setNotice('Delivery address removed.');
    } catch (deleteError) {
      setError(
        deleteError instanceof Error
          ? deleteError.message
          : 'Could not remove the delivery address.',
      );
    } finally {
      setDeletingAddressId(null);
    }
  }

  if (loading) return null;

  if (!profile) {
    return (
      <main className="mx-auto min-h-[70vh] max-w-7xl px-6 py-12 sm:px-10 sm:py-16">
        <p className="text-sm text-red-800" role="alert">
          {error || 'Could not load your profile.'}
        </p>
        <button
          className="mt-5 min-h-11 bg-[#65704f] px-5 text-sm text-white"
          onClick={() => {
            markLoading();
            setLoadAttempt((attempt) => attempt + 1);
          }}
          type="button"
        >
          Try again
        </button>
      </main>
    );
  }

  return (
    <main className="mx-auto min-h-[70vh] max-w-7xl px-6 py-12 sm:px-10 sm:py-16">
      <header className="border-b border-stone-300 pb-6">
        <p className="text-xs uppercase tracking-[0.2em] text-[#65704f]">
          Your Nivara account
        </p>
        <h1 className="mt-3 font-serif text-4xl sm:text-5xl">
          Profile &amp; settings
        </h1>
        <p className="mt-3 text-sm text-stone-600">
          Update your personal and delivery details for future orders.
        </p>
      </header>

      {error && (
        <p
          className="mt-6 border border-red-300 bg-red-50 p-4 text-sm text-red-800"
          role="alert"
        >
          {error}
        </p>
      )}
      {notice && (
        <p
          className="mt-6 border border-[#65704f]/30 bg-[#65704f]/10 p-4 text-sm text-[#3d4632]"
          role="status"
        >
          {notice}
        </p>
      )}

      <div className="mt-8 grid items-start gap-8 lg:grid-cols-[0.8fr_1.2fr]">
        <section
          aria-labelledby="personal-details-title"
          className="rounded-lg border border-stone-300 bg-white p-5 sm:p-6"
        >
          <h2 className="font-serif text-2xl" id="personal-details-title">
            Personal details
          </h2>
          <form className="mt-5 space-y-4" onSubmit={handleProfileSave}>
            <label className="block text-sm" htmlFor="profile-name">
              Full name
              <input
                autoComplete="name"
                className="mt-2 min-h-12 w-full border border-stone-300 px-3"
                id="profile-name"
                maxLength={120}
                onChange={(event) => setDisplayNameInput(event.target.value)}
                required
                value={displayNameInput}
              />
            </label>
            <label className="block text-sm" htmlFor="profile-email">
              Email address
              <input
                className="mt-2 min-h-12 w-full border border-stone-300 bg-stone-100 px-3 text-stone-600"
                id="profile-email"
                readOnly
                value={profile.email ?? ''}
              />
            </label>
            <label className="block text-sm" htmlFor="profile-phone">
              Contact phone (optional)
              <input
                autoComplete="tel"
                className="mt-2 min-h-12 w-full border border-stone-300 px-3"
                id="profile-phone"
                onChange={(event) => setProfilePhone(event.target.value)}
                placeholder="+8801XXXXXXXXX"
                type="tel"
                value={profilePhone}
              />
            </label>
            <button
              className="min-h-11 bg-[#65704f] px-5 text-sm font-medium text-white disabled:opacity-60"
              disabled={profileBusy}
              type="submit"
            >
              {profileBusy ? (
                <>
                  <Skeleton className="h-4 w-28 bg-white/40" />
                  <span className="sr-only">Saving profile</span>
                </>
              ) : (
                'Save profile'
              )}
            </button>
          </form>
        </section>

        <section aria-labelledby="delivery-addresses-title">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="font-serif text-2xl" id="delivery-addresses-title">
                Delivery addresses
              </h2>
              <p className="mt-1 text-sm text-stone-600">
                Save addresses and choose the default for your next order.
              </p>
            </div>
            {!addressFormOpen && (
              <button
                className="min-h-10 border border-[#65704f] px-4 text-sm text-[#3d4632] hover:bg-[#65704f] hover:text-white"
                onClick={startNewAddress}
                type="button"
              >
                Add address
              </button>
            )}
          </div>

          <div className="mt-5 space-y-4">
            {addresses.length === 0 && !addressFormOpen && (
              <p className="rounded-lg border border-dashed border-stone-300 p-5 text-sm text-stone-600">
                No delivery addresses saved yet.
              </p>
            )}
            {addresses.map((savedAddress) => (
              <article
                className="rounded-lg border border-stone-300 bg-white p-5"
                key={savedAddress.id}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="text-sm leading-6">
                    <p className="font-medium text-stone-900">
                      {savedAddress.label || savedAddress.recipientName}
                      {savedAddress.isDefault && (
                        <span className="ml-2 inline-block rounded-full bg-[#65704f]/10 px-2 py-0.5 text-xs text-[#3d4632]">
                          Default
                        </span>
                      )}
                    </p>
                    <p className="mt-1 text-stone-700">
                      {savedAddress.recipientName} · {savedAddress.phone}
                    </p>
                    <p className="text-stone-600">
                      {savedAddress.addressLine}, {savedAddress.area},{' '}
                      {savedAddress.upazilaThana}, {savedAddress.district},{' '}
                      {savedAddress.division}
                      {savedAddress.postalCode
                        ? ` ${savedAddress.postalCode}`
                        : ''}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-3 text-sm">
                    <button
                      className="text-[#3d4632] underline underline-offset-4 hover:text-[#8b604b]"
                      onClick={() => startEditAddress(savedAddress)}
                      type="button"
                    >
                      Edit
                    </button>
                    {!savedAddress.isDefault && (
                      <button
                        className="text-[#3d4632] underline underline-offset-4 hover:text-[#8b604b] disabled:opacity-50"
                        disabled={addressBusy}
                        onClick={() => void handleSetDefault(savedAddress)}
                        type="button"
                      >
                        Set as default
                      </button>
                    )}
                    <button
                      className="text-red-800 underline underline-offset-4 hover:text-red-950 disabled:opacity-50"
                      disabled={deletingAddressId === savedAddress.id}
                      onClick={() => void handleDeleteAddress(savedAddress)}
                      type="button"
                    >
                      {deletingAddressId === savedAddress.id ? (
                        <>
                          <Skeleton className="inline-block h-3 w-14" />
                          <span className="sr-only">Removing address</span>
                        </>
                      ) : (
                        'Remove'
                      )}
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>

          {addressFormOpen && (
            <form
              className="mt-5 space-y-4 rounded-lg border border-stone-300 bg-white p-5 sm:p-6"
              onSubmit={handleAddressSave}
            >
              <div className="flex items-start justify-between gap-3">
                <h3 className="font-serif text-xl">
                  {editingAddressId ? 'Edit delivery address' : 'New delivery address'}
                </h3>
                <button
                  aria-label="Close address form"
                  className="text-lg leading-none text-stone-600 hover:text-stone-900"
                  onClick={() => setAddressFormOpen(false)}
                  type="button"
                >
                  ×
                </button>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block text-sm" htmlFor="address-label">
                  Address label (optional)
                  <input
                    className="mt-2 min-h-11 w-full border border-stone-300 px-3"
                    id="address-label"
                    onChange={(event) =>
                      setAddressForm((current) => ({
                        ...current,
                        label: event.target.value,
                      }))
                    }
                    value={addressForm.label}
                  />
                </label>
                <label className="block text-sm" htmlFor="address-recipient">
                  Recipient name
                  <input
                    autoComplete="name"
                    className="mt-2 min-h-11 w-full border border-stone-300 px-3"
                    id="address-recipient"
                    onChange={(event) =>
                      setAddressForm((current) => ({
                        ...current,
                        recipientName: event.target.value,
                      }))
                    }
                    required
                    value={addressForm.recipientName}
                  />
                </label>
                <label className="block text-sm" htmlFor="address-phone">
                  Bangladesh mobile number
                  <input
                    autoComplete="tel"
                    className="mt-2 min-h-11 w-full border border-stone-300 px-3"
                    id="address-phone"
                    onChange={(event) =>
                      setAddressForm((current) => ({
                        ...current,
                        phone: event.target.value,
                      }))
                    }
                    placeholder="+8801XXXXXXXXX"
                    required
                    type="tel"
                    value={addressForm.phone}
                  />
                </label>
                <label className="block text-sm" htmlFor="address-division">
                  Division
                  <input
                    className="mt-2 min-h-11 w-full border border-stone-300 px-3"
                    id="address-division"
                    onChange={(event) =>
                      setAddressForm((current) => ({
                        ...current,
                        division: event.target.value,
                      }))
                    }
                    required
                    value={addressForm.division}
                  />
                </label>
                <label className="block text-sm" htmlFor="address-district">
                  District
                  <input
                    className="mt-2 min-h-11 w-full border border-stone-300 px-3"
                    id="address-district"
                    onChange={(event) =>
                      setAddressForm((current) => ({
                        ...current,
                        district: event.target.value,
                      }))
                    }
                    required
                    value={addressForm.district}
                  />
                </label>
                <label className="block text-sm" htmlFor="address-upazila">
                  Upazila / Thana
                  <input
                    className="mt-2 min-h-11 w-full border border-stone-300 px-3"
                    id="address-upazila"
                    onChange={(event) =>
                      setAddressForm((current) => ({
                        ...current,
                        upazilaThana: event.target.value,
                      }))
                    }
                    required
                    value={addressForm.upazilaThana}
                  />
                </label>
                <label className="block text-sm" htmlFor="address-area">
                  Area / locality
                  <input
                    className="mt-2 min-h-11 w-full border border-stone-300 px-3"
                    id="address-area"
                    onChange={(event) =>
                      setAddressForm((current) => ({
                        ...current,
                        area: event.target.value,
                      }))
                    }
                    required
                    value={addressForm.area}
                  />
                </label>
                <label className="block text-sm sm:col-span-2" htmlFor="address-line">
                  House, road, and street address
                  <input
                    autoComplete="street-address"
                    className="mt-2 min-h-11 w-full border border-stone-300 px-3"
                    id="address-line"
                    onChange={(event) =>
                      setAddressForm((current) => ({
                        ...current,
                        addressLine: event.target.value,
                      }))
                    }
                    required
                    value={addressForm.addressLine}
                  />
                </label>
                <label className="block text-sm" htmlFor="address-postal">
                  Postal code (optional)
                  <input
                    autoComplete="postal-code"
                    className="mt-2 min-h-11 w-full border border-stone-300 px-3"
                    id="address-postal"
                    onChange={(event) =>
                      setAddressForm((current) => ({
                        ...current,
                        postalCode: event.target.value,
                      }))
                    }
                    value={addressForm.postalCode}
                  />
                </label>
              </div>
              <label className="flex items-center gap-3 text-sm">
                <input
                  checked={addressDefault}
                  className="size-4 accent-[#65704f]"
                  onChange={(event) => setAddressDefault(event.target.checked)}
                  type="checkbox"
                />
                Use as my default delivery address
              </label>
              <div className="flex flex-wrap gap-3">
                <button
                  className="min-h-11 bg-[#65704f] px-5 text-sm font-medium text-white disabled:opacity-60"
                  disabled={addressBusy}
                  type="submit"
                >
                  {addressBusy ? (
                    <>
                      <Skeleton className="h-4 w-24 bg-white/40" />
                      <span className="sr-only">Saving address</span>
                    </>
                  ) : editingAddressId ? (
                    'Save changes'
                  ) : (
                    'Save address'
                  )}
                </button>
                <button
                  className="min-h-11 px-4 text-sm text-stone-700 underline underline-offset-4"
                  onClick={() => setAddressFormOpen(false)}
                  type="button"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}
        </section>
      </div>
    </main>
  );
}
