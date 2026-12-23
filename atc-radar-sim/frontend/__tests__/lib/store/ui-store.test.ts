import { useUIStore } from '../../../lib/store/ui-store';

const initialState = useUIStore.getState();
const store = () => useUIStore.getState();

describe('UI store', () => {
    beforeEach(() => {
        useUIStore.setState(initialState, true);
    });

    describe('zoom', () => {
        it('clamps setZoom between 0.5 and 8', () => {
            store().setZoom(20);
            expect(store().radarSettings.zoom).toBe(8);

            store().setZoom(0.1);
            expect(store().radarSettings.zoom).toBe(0.5);

            store().setZoom(2);
            expect(store().radarSettings.zoom).toBe(2);
        });

        it('zooms in and out in 0.05 steps', () => {
            store().setZoom(1);
            store().zoomIn();
            expect(store().radarSettings.zoom).toBeCloseTo(1.05);

            store().zoomOut();
            store().zoomOut();
            expect(store().radarSettings.zoom).toBeCloseTo(0.95);
        });

        it('does not zoom past the limits', () => {
            store().setZoom(8);
            store().zoomIn();
            expect(store().radarSettings.zoom).toBe(8);

            store().setZoom(0.5);
            store().zoomOut();
            expect(store().radarSettings.zoom).toBe(0.5);
        });
    });

    it('sets the radar center without touching other settings', () => {
        store().setRadarCenter({ latitude: 10.8, longitude: 106.6 });
        expect(store().radarSettings.center).toEqual({ latitude: 10.8, longitude: 106.6 });
        expect(store().radarSettings.zoom).toBe(initialState.radarSettings.zoom);
    });

    it.each([
        ['toggleGrid', 'showGrid'],
        ['toggleWaypoints', 'showWaypoints'],
        ['toggleRoutes', 'showRoutes'],
        ['toggleTrails', 'showTrails'],
        ['toggleVectors', 'showVectors'],
    ] as const)('%s flips %s', (action, setting) => {
        const before = store().radarSettings[setting];
        store()[action]();
        expect(store().radarSettings[setting]).toBe(!before);
    });

    it.each([
        ['toggleCommandPanel', 'commandPanelOpen'],
        ['toggleAircraftList', 'aircraftListOpen'],
        ['toggleSettingsPanel', 'settingsPanelOpen'],
    ] as const)('%s flips %s', (action, panel) => {
        const before = store()[panel];
        store()[action]();
        expect(store()[panel]).toBe(!before);
    });
});
