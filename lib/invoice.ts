import { PDFDocument, StandardFonts, rgb } from 'pdf-lib'
import type { Order, Quote } from '@prisma/client'
import { approved, readQuotes } from './revisions'

export async function invoice(order: Order & { quote: Quote | null, user: { email: string } }) {
  const q = order.quote
  if (!q?.confirmedPrice || order.status === 'CANCELLED') return null
  const history = readQuotes(q.adminNotes).revisions
  if (!approved(history, q.confirmedPrice)) return null
  const paid = q.status === 'PAID' && q.paidAt
  const pdf = await PDFDocument.create()
  const page = pdf.addPage([595,842])
  const regular = await pdf.embedFont(StandardFonts.Helvetica)
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold)
  const ink = rgb(.1,.1,.1)
  const orange = rgb(.93,.27,.04)
  function line(value:string, y:number, size=13, heavy=false, x=44) {
    const font = heavy ? bold : regular
    const text = value.replace(/[^ -~]/g,'?')
    page.drawText(text,{x,y,font,size:Math.min(size, 500*size/font.widthOfTextAtSize(text,size)),color:ink})
  }
  page.drawRectangle({x:44,y:777,width:507,height:5,color:orange})
  line('SliceDynamics',735,22,true)
  line(paid ? 'Payment receipt' : 'Pro forma invoice',657,34,true)
  line('Order '+order.orderNumber+'  /  Revision '+history.length,622)
  line('Client   '+order.user.email,578)
  line('Approved   '+history.at(-1)!.responded?.slice(0,10),550)
  if (paid) line('Payment recorded   '+paid.toISOString().slice(0,10),522)
  line('FDM printing',446,18,true)
  line([order.quantity+' x '+order.material, order.finish, order.color, order.infill+'% infill'].join('   /   '),415)
  page.drawRectangle({x:44,y:314,width:507,height:64,color:rgb(1,.94,.9)})
  line(paid ? 'Total paid' : 'Total due',338,16,true,60)
  line('INR '+q.confirmedPrice.toFixed(2),338,18,true,335)
  line('See the approved quote in your client portal for scope and delivery terms.',258,12)
  line('For order records only. This document is not a GST tax invoice.',75,11)
  return { bytes: await pdf.save(), name: (paid ? 'receipt-' : 'proforma-') + order.orderNumber + '-v'+history.length+'.pdf' }
}
