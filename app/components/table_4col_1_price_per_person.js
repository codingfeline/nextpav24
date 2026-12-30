import parse from 'html-react-parser'
import _ from 'lodash'

const Table4col_1_price_per_person = ({ menus, title }) => {
  const sortedMenus = _.orderBy(menus, ['item_id'])
  return (
    <>
      <h3>{title}</h3>
      <table className="menus table-auto">
        <thead>
          <tr>
            <th></th>
            <th>Item</th>
            <th>Description</th>
            <th className="price max-md:hidden">Price</th>
          </tr>
        </thead>
        <tbody>
          {sortedMenus.map((menu, index) => {
            index++
            return (
              <tr key={index}>
                <td className="row_number">{menu.item_id}</td>
                <td className="item">
                  {menu.item}
                  <div className="price-stacked md:hidden">
                    &pound; {menu.price1.toFixed(2)}
                    <span className="setMenu">per person</span>
                  </div>
                </td>
                <td>{parse(menu.description)}</td>
                <td className="price2 max-md:hidden">
                  &pound; {menu.price1.toFixed(2)}
                  <span className="setMenu">per person</span>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </>
  )
}

export default Table4col_1_price_per_person
