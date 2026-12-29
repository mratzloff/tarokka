import type {JSX} from 'react';
import Select, {type MultiValue, type StylesConfig} from 'react-select';

import type {Deck} from '../../types';
import {getCardOptionGroups, getCardOptions, type Option} from './options';

interface CardRemoverProps {
    readonly className?: string;
    readonly deck: Deck;
    readonly onChange: (keys: string[]) => void;
    readonly removedKeys: readonly string[];
}

/** Removes cards from the deck. */
function CardRemover(props: CardRemoverProps): JSX.Element {
    const handleChange = (options: MultiValue<Option>): void => {
        props.onChange(options.map(each => each.value));
    };

    return (
        <div className={props.className}>
            <label htmlFor={ID}>Removed cards</label>
            <Select
                inputId={ID}
                isMulti
                onChange={handleChange}
                options={getCardOptionGroups(props.deck)}
                styles={STYLES}
                value={getCardOptions(props.deck, props.removedKeys)}
            />
        </div>
    );
}

export default CardRemover;

const ID = 'card-remover';

const STYLES: StylesConfig<Option, true> = {container: base => ({...base, flex: 1})};
