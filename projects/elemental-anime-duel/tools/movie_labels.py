"""Label this film's MP4 tracks for QuickTime and other players.

FFmpeg's MP4 muxer writes a plain 'name' in each track's user data.
AVFoundation finds that key but reports no display string. Reserve the
same space for an ISO title so that every media offset stays unchanged.
Only operate on the newly encoded, unpublished fast-start file.
"""
from struct import unpack_from, pack

ENGLISH = bytes.fromhex('15c7')


def label_options(titles):
    options = ['-metadata:s:a', 'language=zxx']  # neither track contains dialogue
    for i, title in enumerate(titles):
        tag = f'-metadata:s:a:{i}'
        options.extend([tag,'handler_name='+title,tag,'title='+title+' '*7])
    return options


def boxes(data, start, end):
    pos = start
    while pos < end:
        size, kind = unpack_from('>I4s', data, pos)
        if size < 8 or pos+size > end:
            raise ValueError(f'Unexpected MP4 layout at {pos}')
        yield kind, pos+8, pos+size
        pos += size


def localize(path, titles):
    with open(path, 'r+b') as f:
        # The muxer always places moov ahead of mdat with +faststart.
        while True:
            offset = f.tell()
            size, kind = unpack_from('>I4s', f.read(8))
            if not 8 <= size < 32*1024*1024 or kind==b'mdat':
                raise ValueError('Need a fast-start MP4')
            if kind==b'moov':
                break
            f.seek(offset+size)
        data = bytearray(f.read(size-8))
        audio = chapters = 0
        for box, first, after in boxes(data,0,len(data)):
            if box!=b'trak':
                continue
            track = {k:(s,e) for k,s,e in boxes(data,first,after)}
            media = {k:(s,e) for k,s,e in boxes(data,*track[b'mdia'])}
            h = media[b'hdlr'][0]+8
            handler = data[h:h+4]
            if handler==b'text':
                start, end = media[b'mdhd']
                cursor = start+(32 if data[start]==1 else 20)
                if cursor+4!=end:
                    raise ValueError('Check the chapter media header')
                data[cursor:cursor+2] = ENGLISH
                chapters+=1
            if handler!=b'soun':
                continue
            title = titles[audio].encode('utf8')
            expected = title + b' '*7
            replacement = b'titl' + pack('>I',0) + ENGLISH + title + b'\0'
            for k,s,e in boxes(data,*track[b'udta']):
                if k==b'name' and data[s:e]==expected:
                    data[s-4:e] = replacement
                    break
            else:
                raise ValueError('Audio title space was not reserved')
            audio+=1
        if audio!=len(titles) or chapters!=1 or len(data)!=size-8:
            raise ValueError('Track layout changed')
        f.seek(offset+8)
        f.write(data)
