import { useListServices, getListServicesQueryKey, useListProfessionals, getListProfessionalsQueryKey, useGetAvailability, getGetAvailabilityQueryKey, useCreateAppointment } from '@workspace/api-client-react';
import { useQueryClient } from '@tanstack/react-query';

export function useBookingFlow() {
  const queryClient = useQueryClient();
  
  // Data queries
  const servicesQuery = useListServices(undefined, { query: { enabled: true, queryKey: getListServicesQueryKey() } });
  const professionalsQuery = useListProfessionals(
    { active: true },
    { query: { enabled: true, queryKey: getListProfessionalsQueryKey({ active: true }) } }
  );

  const createAppointment = useCreateAppointment();

  return {
    servicesQuery,
    professionalsQuery,
    createAppointment,
  };
}
