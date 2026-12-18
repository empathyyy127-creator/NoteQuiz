import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { BankParseError, checkSelection, parseBank, toMarkdown } from '../src/markdown'
import { advanceRound, gradeRound, score, startRound } from '../src/session'
import { KEY, LEGACY_KEY, addBank, currentBank, loadData, recordMiss, removeBank, removeMiss, saveData, selectBank, updateRound } from '../src/storage'

const raw = readFileSync(new URL('../src/sample.md', import.meta.url),'utf8')
const sample = parseBank(raw)

test('五道示例题覆盖三种类型，支持 BOM 与 CRLF', () => {
  assert.deepEqual(sample.questions.map(q => q.kind),['single','multiple','single','card','card'])
  assert.deepEqual(parseBank('\uFEFF' + raw.replaceAll('\n','\r\n')),sample)
})
test('客观题完整匹配，多选不受选中顺序影响', () => {
  const [single,multi,,card] = sample.questions
  assert.equal(checkSelection(single,['A']),true)
  assert.equal(checkSelection(single,['B']),false)
  assert.equal(checkSelection(multi,['C','A']),true)
  assert.equal(checkSelection(multi,['C']),false)
  assert.equal(checkSelection(multi,['A','A']),false)
  assert.equal(checkSelection(card,[]),false)
})
test('错题导出保留参考答案、解析，可再次导入', () => {
  const bank = { title:'NoteQuiz 错题本', questions:[sample.questions[0], sample.questions[3]] }
  assert.deepEqual(parseBank(toMarkdown(bank)),bank)
  const localized = '## [多选] 哪两项？\nA. 一\nB. 二\n答案：A，B\n解析：一行\n\n二行'
  assert.equal(parseBank(localized).questions[0].explanation,'一行\n\n二行')
})
test('导入报告行号，拒绝非法选项、重复题和空白内容', () => {
  assert.throws(() => parseBank('# 标题\n## [问答] 坏格式'),/Line 2/)
  assert.throws(() => parseBank('## [单选] Q\nA. x\nB. y\n答案: Z'),/Line 1/)
  assert.throws(() => parseBank('## [单选] Q\nA. x\nA. y\n答案: A'),/Line 3/)
  assert.throws(() => parseBank('## [简答] Q\n答案: A\n\n## [简答] Q\n答案: A'),/Duplicate question/)
  assert.throws(() => parseBank('   '),/No questions found/)
  assert.throws(() => parseBank('文'.repeat(180000)),/512 KiB/)
})
test('答错去重累计，只有手动掌握才移出', () => {
  const first = recordMiss([],sample.questions[0])
  const again = recordMiss(first,sample.questions[0])
  assert.equal(again.length,1)
  assert.equal(again[0].times,2)
  assert.deepEqual(removeMiss(again,sample.questions[0].id),[])
})
test('判题不可重复，按已答题计分，最后一题能结束', () => {
  const r0 = startRound('bank','测试',sample.questions.slice(0,2))
  assert.equal(score(r0).percent,null)
  assert.equal(advanceRound(r0),r0)
  const r1 = gradeRound(r0,true)
  assert.equal(gradeRound(r1,false),r1)
  const r2 = gradeRound(advanceRound(r1),false)
  assert.deepEqual(score(r2),{ correct:1, answered:2, percent:50 })
  assert.equal(advanceRound(r2).done,true)
})
test('持久化保留进度和主题，损坏与配额异常可处理', () => {
  const values = new Map<string,string>()
  const s = { getItem:(key:string) => values.get(key) ?? null, setItem:(key:string,v:string) => { values.set(key,v) } }
  const seeded = addBank(loadData('dark',s).data,sample).data
  const data = updateRound({...seeded,misses:recordMiss([],sample.questions[0])},gradeRound(startRound('bank','Test',sample.questions),false))
  assert.equal(saveData(data,s),'')
  assert.deepEqual(loadData('light',s).data,data)
  s.setItem(KEY,'{"data":{"bank":3}}')
  assert.match(loadData('light',s).warning,/Could not read/)
  assert.match(saveData(data,{setItem:() => { throw Error('quota') }}),/Could not save/)
})

test('English samples and exports stay in English; legacy Chinese banks still parse', () => {
  assert.doesNotMatch(raw, /\p{Script=Han}/u)
  assert.match(toMarkdown(sample), /## \[Card\].*\nAnswer:/)
  assert.equal(parseBank('## [简答] 什么是回忆？\n答案: 在不看资料时回想。').questions[0].kind, 'card')
  assert.equal(parseBank('## [card] Recall\nanswer: From memory.').questions[0].reference, 'From memory.')
})

test('v0.1 migration preserves the bank, mistakes, theme and resumable progress without erasing legacy data', () => {
  const legacyRound = gradeRound(startRound('bank',sample.title,sample.questions),false)
  const legacy = JSON.stringify({ version:1, data:{bank:sample, misses:recordMiss([],sample.questions[0]),theme:'dark',round:legacyRound} })
  const values = new Map([[LEGACY_KEY,legacy]])
  const storage = {getItem:(k:string)=>values.get(k)??null,setItem:(k:string,v:string)=>{ values.set(k,v) }}
  const migrated=loadData('light',storage)
  assert.equal(migrated.migrated,true)
  assert.deepEqual(currentBank(migrated.data)?.round,legacyRound)
  assert.equal(migrated.data.theme,'dark')
  assert.equal(migrated.data.misses.length,1)
  assert.equal(saveData(migrated.data,storage),'')
  assert.equal(values.get(LEGACY_KEY),legacy)
  assert.equal(loadData('light',storage).migrated,false)
})
test('banks retain separate rounds and removing a bank keeps shared mistakes', () => {
  let d=addBank(loadData('light',{getItem:()=>null}).data,sample).data
  const first=d.activeBankId!
  const round=gradeRound(startRound('bank','One',sample.questions),true)
  d=updateRound({...d,misses:recordMiss([],sample.questions[0])},round)
  const other=parseBank('# Other bank\n## [Card] A second prompt\nAnswer: Second answer')
  d=addBank(d,other).data
  assert.equal(currentBank(d)?.round,null)
  d=updateRound(d,gradeRound(startRound('bank','Two',other.questions),false))
  assert.deepEqual(currentBank(selectBank(d,first))?.round,round)
  assert.equal(addBank(d,other).reused,true)
  assert.equal(removeBank(d,first).misses.length,1)
})
test('import feedback carries the line number for an actionable error', () => {
  assert.throws(()=>parseBank('# Broken\n## [Single] A prompt\nA. One\nB. Two'),(err:unknown)=>
    err instanceof BankParseError && err.line===2 && err.message.includes('Answer: A'))
})
