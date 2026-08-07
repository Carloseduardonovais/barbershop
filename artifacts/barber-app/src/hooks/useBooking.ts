import {
  useListServices,
  getListServicesQueryKey,
  useListProfessionals,
  getListProfessionalsQueryKey,
  useCreateAppointment,
} from '@workspace/api-client-react';

export function useBookingFlow() {
  const servicesQuery = useListServices(undefined, {
    query: { enabled: true, queryKey: getListServicesQueryKey() },
  });
  const professionalsQuery = useListProfessionals(
    { active: true },
    { query: { enabled: true, queryKey: getListProfessionalsQueryKey({ active: true }) } },
  );
  const createAppointment = useCreateAppointment();

  return { servicesQuery, professionalsQuery, createAppointment };
}
