import { createContext, useCallback, useContext, useMemo, useState } from "react";
import type { ReactNode } from "react";
import type { Aircraft, Medicine, Mission, SupplyRequest } from "../types";
import { MEDICINES } from "../mocks/medicines";
import { REQUESTS } from "../mocks/requests";
import { AIRCRAFT } from "../mocks/aircraft";
import { MISSIONS } from "../mocks/missions";

/**
 * In-memory demo state shared across pages.
 *
 * IMPORTANT: this is NOT persistence. Everything lives in browser memory
 * for the prototype navigation and resets on page reload. No database
 * connection exists at this stage.
 */
interface MockDataContextValue {
  medicines: Medicine[];
  requests: SupplyRequest[];
  missions: Mission[];
  aircraft: Aircraft[];
  addMedicine: (medicine: Medicine) => void;
  adjustMedicineStock: (medicineId: string, delta: number) => void;
  addRequest: (request: SupplyRequest) => void;
  setRequestStatus: (requestId: string, status: SupplyRequest["status"]) => void;
  addMission: (mission: Mission) => void;
  setMissionStatus: (missionId: string, status: Mission["status"]) => void;
  addAircraft: (aircraft: Aircraft) => void;
}

const MockDataContext = createContext<MockDataContextValue | null>(null);

export function MockDataProvider({ children }: { children: ReactNode }) {
  const [medicines, setMedicines] = useState<Medicine[]>(MEDICINES);
  const [requests, setRequests] = useState<SupplyRequest[]>(REQUESTS);
  const [missions, setMissions] = useState<Mission[]>(MISSIONS);
  const [aircraft, setAircraft] = useState<Aircraft[]>(AIRCRAFT);

  const addMedicine = useCallback((medicine: Medicine) => {
    setMedicines((prev) => [medicine, ...prev]);
  }, []);

  const adjustMedicineStock = useCallback((medicineId: string, delta: number) => {
    setMedicines((prev) =>
      prev.map((m) =>
        m.id === medicineId ? { ...m, stock: Math.max(0, m.stock + delta) } : m,
      ),
    );
  }, []);

  const addRequest = useCallback((request: SupplyRequest) => {
    setRequests((prev) => [request, ...prev]);
  }, []);

  const setRequestStatus = useCallback((requestId: string, status: SupplyRequest["status"]) => {
    setRequests((prev) => prev.map((r) => (r.id === requestId ? { ...r, status } : r)));
  }, []);

  const addMission = useCallback((mission: Mission) => {
    setMissions((prev) => [mission, ...prev]);
  }, []);

  const setMissionStatus = useCallback((missionId: string, status: Mission["status"]) => {
    setMissions((prev) => prev.map((m) => (m.id === missionId ? { ...m, status } : m)));
  }, []);

  const addAircraft = useCallback((newAircraft: Aircraft) => {
    setAircraft((prev) => [...prev, newAircraft]);
  }, []);

  const value = useMemo<MockDataContextValue>(
    () => ({
      medicines,
      requests,
      missions,
      aircraft,
      addMedicine,
      adjustMedicineStock,
      addRequest,
      setRequestStatus,
      addMission,
      setMissionStatus,
      addAircraft,
    }),
    [
      medicines,
      requests,
      missions,
      aircraft,
      addMedicine,
      adjustMedicineStock,
      addRequest,
      setRequestStatus,
      addMission,
      setMissionStatus,
      addAircraft,
    ],
  );

  return <MockDataContext.Provider value={value}>{children}</MockDataContext.Provider>;
}

export function useMockData(): MockDataContextValue {
  const ctx = useContext(MockDataContext);
  if (!ctx) {
    throw new Error("useMockData must be used within MockDataProvider");
  }
  return ctx;
}