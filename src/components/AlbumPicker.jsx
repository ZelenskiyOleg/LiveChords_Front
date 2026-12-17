import { Autocomplete, AutocompleteItem } from '@heroui/react'
import { useState } from 'react'
import { catalogPath } from '../api/public.js'
import usePublic from '../api/usePublic.js'
import ApiState from './ApiState.jsx'

export default function AlbumPicker({ selected, onSelect, disabled, startContent, endContent, artist = false, required = false }) {
  const [query, setQuery] = useState('')
  const state = usePublic(catalogPath(artist ? 'artists' : 'albums', { q: query }), 250)
  const items = state.data?.items ?? []
  const options = selected && !items.some(item => item.id === selected.id) ? [selected, ...items] : items
  const getLabel = item => artist ? item.name : `${item.title} — ${item.artistName}`

  return (
    <div>
      <Autocomplete
        label={artist ? 'Исполнитель' : 'Добавить в альбом'}
        placeholder={endContent ? ' ' : artist ? 'Поиск по имени' : 'Поиск по названию или исполнителю'}
        startContent={startContent}
        endContent={endContent}
        items={options}
        selectedKey={selected?.id ?? null}
        onInputChange={value => {
          if (selected && value !== getLabel(selected)) onSelect(null)
          setQuery(value)
        }}
        onSelectionChange={key => onSelect(options.find(item => item.id === key) ?? null)}
        isLoading={state.loading}
        isDisabled={disabled}
        isRequired={required}
        listboxProps={{ emptyContent: state.loading ? 'Загрузка…' : 'Совпадений нет.' }}
      >
        {item => <AutocompleteItem key={item.id} textValue={getLabel(item)}>{getLabel(item)}</AutocompleteItem>}
      </Autocomplete>
      {state.error && <ApiState state={state} />}
    </div>
  )
}
