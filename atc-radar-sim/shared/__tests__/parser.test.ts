import {
    parseManualCommand,
    parseDistanceCommand,
    parseCommand,
    formatCommand,
} from '../src/utils/parser';

describe('Command Parser', () => {
    describe('parseManualCommand', () => {
        describe('altitude', () => {
            it('parses descend and climb', () => {
                expect(parseManualCommand('VNA123', 'D120')).toMatchObject({
                    type: 'DESCEND', callsign: 'VNA123', value: 120, raw: 'VNA123 D120', valid: true,
                });
                expect(parseManualCommand('VNA123', 'C90')).toMatchObject({
                    type: 'CLIMB', value: 90, valid: true,
                });
            });

            it('parses stop descend and stop climb', () => {
                expect(parseManualCommand('VNA123', 'SD90')).toMatchObject({ type: 'DESCEND', value: 90, valid: true });
                expect(parseManualCommand('VNA123', 'SC120')).toMatchObject({ type: 'CLIMB', value: 120, valid: true });
            });

            it('rejects flight levels with too many digits', () => {
                expect(parseManualCommand('VNA123', 'D1000')).toMatchObject({
                    type: 'MAINTAIN', valid: false, error: 'Invalid command format',
                });
            });
        });

        describe('heading', () => {
            it('parses turn right, turn left and fly heading', () => {
                expect(parseManualCommand('VNA123', 'R270')).toMatchObject({ type: 'TURN_RIGHT', value: 270, valid: true });
                expect(parseManualCommand('VNA123', 'L090')).toMatchObject({ type: 'TURN_LEFT', value: 90, valid: true });
                expect(parseManualCommand('VNA123', 'F180')).toMatchObject({ type: 'DIRECT', value: 180, valid: true });
            });

            it('marks heading 360 or more as invalid', () => {
                expect(parseManualCommand('VNA123', 'R360')).toMatchObject({
                    type: 'TURN_RIGHT', value: 360, valid: false, error: 'Invalid heading',
                });
            });

            it('requires three heading digits', () => {
                expect(parseManualCommand('VNA123', 'R90')).toMatchObject({ type: 'MAINTAIN', valid: false });
            });
        });

        describe('direct to waypoint', () => {
            it('accepts the DR and DIRECT prefixes', () => {
                expect(parseManualCommand('VNA123', 'DRPCA')).toMatchObject({
                    type: 'DIRECT_WAYPOINT', value: 'PCA', valid: true,
                });
                expect(parseManualCommand('VNA123', 'DIRECTTSH')).toMatchObject({
                    type: 'DIRECT_WAYPOINT', value: 'TSH', valid: true,
                });
            });
        });

        describe('speed', () => {
            it('parses increase and reduce speed', () => {
                expect(parseManualCommand('VNA123', 'IS280')).toMatchObject({ type: 'INCREASE_SPEED', value: 280, valid: true });
                expect(parseManualCommand('VNA123', 'RS240')).toMatchObject({ type: 'REDUCE_SPEED', value: 240, valid: true });
            });

            it('marks speeds outside 50-500 kt as invalid', () => {
                expect(parseManualCommand('VNA123', 'IS600')).toMatchObject({ valid: false, error: 'Invalid speed' });
                expect(parseManualCommand('VNA123', 'RS040')).toMatchObject({ valid: false, error: 'Invalid speed' });
            });
        });

        describe('mach', () => {
            it('parses increase and reduce mach', () => {
                expect(parseManualCommand('VNA123', 'IM0.80')).toMatchObject({ type: 'INCREASE_MACH', value: 0.8, valid: true });
                expect(parseManualCommand('VNA123', 'RM0.76')).toMatchObject({ type: 'REDUCE_MACH', value: 0.76, valid: true });
            });

            it('marks mach outside 0.30-0.99 as invalid', () => {
                expect(parseManualCommand('VNA123', 'IM0.2')).toMatchObject({ valid: false, error: 'Invalid Mach number' });
            });

            it('rejects more than two decimal places', () => {
                expect(parseManualCommand('VNA123', 'IM0.785')).toMatchObject({ type: 'MAINTAIN', valid: false });
            });
        });

        it('parses contact and identify', () => {
            expect(parseManualCommand('VNA123', 'CT')).toMatchObject({ type: 'CONTACT', valid: true });
            expect(parseManualCommand('VNA123', 'ID')).toMatchObject({ type: 'IDENTIFY', valid: true });
        });

        it('is case-insensitive and trims input', () => {
            expect(parseManualCommand(' vna123 ', ' d120 ')).toMatchObject({
                type: 'DESCEND', callsign: 'VNA123', value: 120, raw: 'VNA123 D120', valid: true,
            });
        });

        it('rejects unknown clearances', () => {
            expect(parseManualCommand('VNA123', 'XYZ')).toMatchObject({
                type: 'MAINTAIN', valid: false, error: 'Invalid command format',
            });
        });
    });

    describe('parseDistanceCommand', () => {
        it('parses DT and DISTANCE with two items', () => {
            expect(parseDistanceCommand('DT VNA123 TSH')).toMatchObject({
                type: 'DISTANCE', value: { item1: 'VNA123', item2: 'TSH' }, valid: true,
            });
            expect(parseDistanceCommand('distance vna123 ual456')).toMatchObject({
                type: 'DISTANCE', value: { item1: 'VNA123', item2: 'UAL456' }, valid: true,
            });
        });

        it('requires exactly two items', () => {
            expect(parseDistanceCommand('DT VNA123')).toMatchObject({ valid: false });
            expect(parseDistanceCommand('DT A B C')).toMatchObject({ valid: false });
        });

        it('requires the DT or DISTANCE keyword', () => {
            expect(parseDistanceCommand('XX VNA123 TSH')).toMatchObject({
                valid: false, error: 'Command must start with DISTANCE or DT',
            });
        });
    });

    describe('parseCommand', () => {
        it('splits callsign and clearance', () => {
            expect(parseCommand('VNA123 D120')).toMatchObject({ type: 'DESCEND', callsign: 'VNA123', value: 120 });
        });

        it('routes distance commands', () => {
            expect(parseCommand('dt VNA123 TSH')).toMatchObject({ type: 'DISTANCE', valid: true });
        });

        it('requires a clearance', () => {
            expect(parseCommand('VNA123')).toMatchObject({
                valid: false, error: 'Command must include callsign and clearance',
            });
        });
    });

    describe('formatCommand', () => {
        const fmt = (input: string) => formatCommand(parseCommand(input));

        it('formats altitude commands', () => {
            expect(fmt('VNA123 D120')).toBe('VNA123 Descend to Flight Level 120');
            expect(fmt('VNA123 C90')).toBe('VNA123 Climb to Flight Level 90');
        });

        it('pads headings to three digits', () => {
            expect(fmt('VNA123 L090')).toBe('VNA123 Turn left heading 090');
            expect(fmt('VNA123 R270')).toBe('VNA123 Turn right heading 270');
            expect(fmt('VNA123 F005')).toBe('VNA123 Fly heading 005');
        });

        it('formats speed commands', () => {
            expect(fmt('VNA123 IS280')).toBe('VNA123 Increase speed to 280 knots');
            expect(fmt('VNA123 RS240')).toBe('VNA123 Reduce speed to 240 knots');
            expect(fmt('VNA123 RM0.76')).toBe('VNA123 Reduce Mach number to 0.76');
        });

        it('formats identify', () => {
            expect(fmt('VNA123 ID')).toBe('VNA123 Identified');
        });
    });
});
