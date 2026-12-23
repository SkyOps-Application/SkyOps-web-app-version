import { AircraftData } from '@atc-radar-sim/shared';
import { useAircraftStore } from '../../../lib/store/aircraft-store';

const aircraft = (id: string, overrides: Partial<AircraftData> = {}): AircraftData =>
    ({ id, callsign: id.toUpperCase(), labelRotation: 0, ...overrides } as AircraftData);

const store = () => useAircraftStore.getState();

describe('aircraft store', () => {
    beforeEach(() => {
        store().clearAll();
    });

    it('adds and removes aircraft', () => {
        store().addAircraft(aircraft('a1'));
        store().addAircraft(aircraft('a2'));
        expect(store().aircraft.map((ac) => ac.id)).toEqual(['a1', 'a2']);

        store().removeAircraft('a1');
        expect(store().aircraft.map((ac) => ac.id)).toEqual(['a2']);
    });

    it('finds aircraft by id', () => {
        store().addAircraft(aircraft('a1'));
        expect(store().getAircraft('a1')?.callsign).toBe('A1');
        expect(store().getAircraft('missing')).toBeUndefined();
    });

    describe('updateAircraft', () => {
        it('replaces the matching aircraft', () => {
            store().addAircraft(aircraft('a1', { callsign: 'OLD' }));
            store().updateAircraft(aircraft('a1', { callsign: 'NEW' }));
            expect(store().getAircraft('a1')?.callsign).toBe('NEW');
        });

        it('keeps the user label rotation when the server sends 0', () => {
            store().addAircraft(aircraft('a1', { labelRotation: 90 }));
            store().updateAircraft(aircraft('a1', { labelRotation: 0 }));
            expect(store().getAircraft('a1')?.labelRotation).toBe(90);
        });

        it('applies a new non-zero label rotation', () => {
            store().addAircraft(aircraft('a1', { labelRotation: 90 }));
            store().updateAircraft(aircraft('a1', { labelRotation: 180 }));
            expect(store().getAircraft('a1')?.labelRotation).toBe(180);
        });
    });

    describe('batchUpdateAircraft', () => {
        it('updates existing aircraft and appends new ones', () => {
            store().addAircraft(aircraft('a1', { callsign: 'OLD' }));
            store().batchUpdateAircraft([aircraft('a1', { callsign: 'NEW' }), aircraft('a2')]);

            expect(store().aircraft.map((ac) => ac.id)).toEqual(['a1', 'a2']);
            expect(store().getAircraft('a1')?.callsign).toBe('NEW');
        });

        it('never overwrites label rotation from the server', () => {
            store().addAircraft(aircraft('a1', { labelRotation: 90 }));
            store().batchUpdateAircraft([aircraft('a1', { labelRotation: 270 })]);
            expect(store().getAircraft('a1')?.labelRotation).toBe(90);
        });
    });

    it('selects aircraft and clears everything', () => {
        store().addAircraft(aircraft('a1'));
        store().selectAircraft('a1');
        expect(store().selectedAircraftId).toBe('a1');

        store().clearAll();
        expect(store().aircraft).toEqual([]);
        expect(store().selectedAircraftId).toBeNull();
    });
});
