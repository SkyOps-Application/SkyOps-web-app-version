import { formatCommand, parseCommand } from '../src/utils/parser';

describe('formatCommand', () => {
    it('formats increase mach', () => {
        expect(formatCommand(parseCommand('VNA123 IM0.80'))).toBe('VNA123 Increase Mach number to 0.8');
    });

    it('formats contact without a frequency', () => {
        expect(formatCommand(parseCommand('VNA123 CT'))).toBe('VNA123 Contact');
    });

    it('formats contact with a frequency', () => {
        expect(formatCommand({ type: 'CONTACT', callsign: 'VNA123', value: '125.3', raw: '', valid: true }))
            .toBe('VNA123 Contact 125.3');
    });
});
