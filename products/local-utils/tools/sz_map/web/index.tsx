import { useEffect, useState } from 'react'
import { Button, Modal, Space, Typography } from 'antd'
import metroData from '../src/metro_data.js'
import {
  cadastralLegend,
  cadastralScale,
  expandMetro,
  metroLegend,
  queryNotice,
  sources,
  type LegendItem,
} from '../src/index'
import CadastralMap from './components/map'
import OverlayMap from './components/overlay'
import './index.css'

const metroLines = metroLegend(expandMetro(metroData).lines)

function Swatch({ item }: { item: LegendItem }) {
  const style =
    item.kind === 'line'
      ? { borderTop: `${item.thick}px solid ${item.color}` }
      : { background: item.color, border: `1px solid ${item.stroke}` }
  return (
    <span className="swatch">
      <i className={`mark ${item.kind}`} style={style} />
      <span>
        {item.name}
        {item.note ? <span className="legend-note"> {item.note}</span> : null}
      </span>
    </span>
  )
}

export default function SzMapPage() {
  const [district, setDistrict] = useState<string | null>(null)
  const [layered, setLayered] = useState(true)
  const [notice, setNotice] = useState(true)

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('view') === 'official') {
      window.location.replace(sources.cadastral)
    }
  }, [])

  return (
    <main className="sz-map">
      <div className="title-row">
        <Typography.Title level={4}>深圳规划地图</Typography.Title>
        <Space>
          <Button onClick={() => setLayered((current) => !current)}>
            {layered ? '线划地图' : '高德对照'}
          </Button>
          <Button onClick={() => window.location.assign(sources.cadastral)}>官方地图</Button>
        </Space>
      </div>
      <Typography.Paragraph type="secondary">
        {layered
          ? `下面一层是高德地图。比例尺到 1:${cadastralScale} 及更细时，才在上面盖半透明的地籍宗地。`
          : '底图是深圳市行政区，上面是地籍图的宗地。绿色是登记发证，黄色是备案。放大后标出道路和地铁站。'}
      </Typography.Paragraph>
      <div className="layout">
        <aside className="board legend">
          <section className="cadastral-legend">
            <h2>地籍图图例</h2>
            {cadastralLegend.map((item) => (
              <Swatch key={item.name} item={item} />
            ))}
            <p className="source">
              <a href={sources.cadastral} target="_blank" rel="noreferrer">
                地籍图查询
              </a>
            </p>
          </section>
          {!layered ? (
            <section>
              <h2>地铁</h2>
              {metroLines.map((item) => (
                <Swatch
                  key={item.name}
                  item={{
                    name: item.name,
                    kind: 'line',
                    color: item.color,
                    stroke: item.color,
                    thick: 4,
                  }}
                />
              ))}
              <p className="source">路线和站点来自 OpenStreetMap。放大后标出站名和途经线路。</p>
            </section>
          ) : null}
        </aside>
        <div className="board">
          {layered ? (
            <OverlayMap />
          ) : (
            <CadastralMap
              district={district}
              onDistrict={(name) => setDistrict((current) => (current === name ? null : name))}
            />
          )}
        </div>
      </div>
      <Modal
        open={notice}
        title={queryNotice.title}
        width={560}
        onCancel={() => setNotice(false)}
        footer={
          <Button type="primary" onClick={() => setNotice(false)}>
            知道了
          </Button>
        }
      >
        <div className="notice-pop">
          <p>{queryNotice.lead}</p>
          <ul>
            {queryNotice.items.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      </Modal>
    </main>
  )
}
