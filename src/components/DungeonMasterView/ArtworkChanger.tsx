import type {JSX} from 'react';
import Select, {type SingleValue, type StylesConfig} from 'react-select';

import type {Artwork} from '../../types';
import type {Option} from './options';

interface ArtworkChangerProps {
    readonly artwork: readonly Artwork[];
    readonly artworkKey: string;
    readonly className?: string;
    readonly onChange: (key: string) => void;
}

/** Changes the artwork of the cards. */
function ArtworkChanger(props: ArtworkChangerProps): JSX.Element {
    const options = props.artwork.map((each): Option => ({label: each.name, value: each.key}));

    const handleChange = (option: SingleValue<Option>): void => {
        if (option) {
            props.onChange(option.value);
        }
    };

    return (
        <div className={props.className}>
            <label htmlFor={ID}>Artwork</label>
            <Select
                inputId={ID}
                onChange={handleChange}
                options={options}
                styles={STYLES}
                value={options.find(each => each.value === props.artworkKey)}
            />
        </div>
    );
}

export default ArtworkChanger;

const ID = 'artwork-changer';

const STYLES: StylesConfig<Option, false> = {container: base => ({...base, flex: 1})};
