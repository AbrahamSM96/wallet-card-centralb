import { Button } from '@/components/atoms/button'
import { Input } from '@/components/atoms/input'

type CustomerSearchProps = {
  defaultValue: string
  estado?: string
}

/**
 * Searches by customer identity or public card code with a GET form.
 *
 * @param props - Current search state.
 * @param props.defaultValue - Query shown in the input.
 * @param props.estado - Customer list tab preserved across searches.
 */
export function CustomerSearch({
  defaultValue,
  estado,
}: CustomerSearchProps): React.JSX.Element {
  return (
    <form className="flex gap-2" method="get">
      {estado ? <input name="estado" type="hidden" value={estado} /> : null}
      <Input
        aria-label="Buscar clientes"
        className="h-11 flex-1"
        defaultValue={defaultValue}
        name="q"
        placeholder="Nombre, teléfono o CB-XXXX"
        type="search"
      />
      <Button className="h-11" type="submit">
        Buscar
      </Button>
    </form>
  )
}
