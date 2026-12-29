import type {JSX} from 'react';

import type {HighCard, LowCard, SpreadCard} from '../../types';

interface ScriptProps<Draw> {
    readonly draw: Draw;
    readonly place: SpreadCard;
}

/** What to say for Strahd's enemy, who is an ally of the characters. */
export function AllyScript({draw, place}: ScriptProps<HighCard>): JSX.Element {
    const allies = draw.allies.map((name, index) => (
        <Ally
            key={name}
            name={name}
            secretText={draw.alliesSecretText[index] ?? ''}
            showName={draw.allies.length > 1}
            text={draw.alliesText[index] ?? ''}
        />
    ));

    return (
        <ol>
            <li>
                <Say text={place.secretText} />
            </li>
            <li>
                <Reveal text={draw.name} />
            </li>
            {allies.length === 1 && <li>{allies}</li>}
            {allies.length > 1 && (
                <li>
                    Pick one: {draw.allies.join(' or ')}:
                    <ol type="a">
                        {allies.map(ally => (
                            <li key={ally.key}>{ally}</li>
                        ))}
                    </ol>
                </li>
            )}
        </ol>
    );
}

/** What to say for the place where the characters will face Strahd. */
export function StrahdScript({draw, place}: ScriptProps<HighCard>): JSX.Element {
    return (
        <ol>
            <li>
                <Say text={place.secretText} />
            </li>
            <li>
                <Reveal text={draw.name} />
            </li>
            <li>
                <div>
                    <Say text={draw.strahdText} />
                </div>
                <Secret text={draw.strahdSecretText} />
            </li>
        </ol>
    );
}

/** What to say for one of the treasures. */
export function TreasureScript({draw, place}: ScriptProps<LowCard>): JSX.Element {
    let value = String(draw.value);
    if (draw.value === 10) {
        value = 'Master';
    }

    return (
        <ol>
            <li>
                <Say text={place.secretText} />
            </li>
            <li>
                <Reveal text={`${value} of ${draw.suit} — The ${draw.name}`} />
            </li>
            <li>
                <div>
                    <Say text={draw.text} />
                </div>
                <Secret text={draw.secretText.replace('treasure', place.name)} />
            </li>
        </ol>
    );
}

interface AllyProps {
    readonly name: string;
    readonly secretText: string;
    readonly showName: boolean;
    readonly text: string;
}

function Ally({name, secretText, showName, text}: AllyProps): JSX.Element {
    return (
        <>
            {showName && (
                <div>
                    <em>{name}.</em>
                </div>
            )}
            <div>
                <Say text={text} />
            </div>
            <Secret text={secretText} />
        </>
    );
}

/** Tells the Dungeon Master to turn a card over. */
function Reveal({text}: {readonly text: string}): JSX.Element {
    return (
        <span>
            <strong>Reveal:</strong> The {text}
        </span>
    );
}

/** Something that only the Dungeon Master may know. It can have more than one paragraph. */
function Secret({text}: {readonly text: string}): JSX.Element {
    return <div className="secret">{text}</div>;
}

/** Tells the Dungeon Master to read something aloud. */
function Say({text}: {readonly text: string}): JSX.Element {
    return (
        <span>
            <strong>Say:</strong> "{text}"
        </span>
    );
}
