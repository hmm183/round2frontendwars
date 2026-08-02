import Papa from 'papaparse';
import type {
  Flight, GateEvent, Baggage, Passenger,
  SecurityScreening, MaintenanceLog, StaffShift, RetailTransaction
} from '../types';

async function loadCSV<T>(filename: string): Promise<T[]> {
  const response = await fetch(`/${filename}`);
  if (!response.ok) throw new Error(`Failed to load ${filename}: ${response.statusText}`);
  const text = await response.text();
  const result = Papa.parse<T>(text, {
    header: true,
    skipEmptyLines: true,
    dynamicTyping: false,
    transformHeader: (h) => h.trim(),
    transform: (v) => (typeof v === 'string' ? v.trim() : v),
  });
  if (result.errors.length > 0) {
    console.warn(`CSV parse warnings for ${filename}:`, result.errors.slice(0, 3));
  }
  
  // Filter out rows with undefined or empty primary ID fields
  return result.data.filter((row: any) => {
    const id = row?.id || row?.flight_id || row?.gate_event_id || row?.bag_id || 
               row?.passenger_id || row?.screening_id || row?.log_id || row?.shift_id || 
               row?.transaction_id;
    return id && String(id).trim() !== '';
  });
}

export async function loadAllData() {
  const [
    flights,
    gateEvents,
    baggage,
    passengers,
    security,
    maintenance,
    staffShifts,
    retail,
  ] = await Promise.all([
    loadCSV<Flight>('flights.csv'),
    loadCSV<GateEvent>('gate_events.csv'),
    loadCSV<Baggage>('baggage.csv'),
    loadCSV<Passenger>('passengers.csv'),
    loadCSV<SecurityScreening>('security_screening.csv'),
    loadCSV<MaintenanceLog>('maintenance_logs.csv'),
    loadCSV<StaffShift>('staff_shifts.csv'),
    loadCSV<RetailTransaction>('retail_transactions.csv'),
  ]);

  return { flights, gateEvents, baggage, passengers, security, maintenance, staffShifts, retail };
}
